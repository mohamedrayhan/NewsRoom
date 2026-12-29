import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import Base, engine, get_db
from app.engine.pipeline import build_broadcast_snapshot
from app.models import IngestionLog, ProviderHealth
from app.scheduler import start_scheduler, stop_scheduler, trigger_initial_ingestion
from app.sse import broadcaster

settings = get_settings()

logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    # Lightweight SQLite schema upgrade for image metadata columns
    if settings.database_url.startswith("sqlite"):
        with engine.begin() as conn:
            existing_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(articles)")).fetchall()}
            migrations = [
                ("image_source", "VARCHAR(120)"),
                ("image_type", "VARCHAR(32) NOT NULL DEFAULT 'placeholder'"),
                ("image_verified", "BOOLEAN NOT NULL DEFAULT 0"),
                ("image_status", "VARCHAR(32) NOT NULL DEFAULT 'missing'"),
            ]
            for col_name, col_def in migrations:
                if col_name not in existing_cols:
                    conn.execute(text(f"ALTER TABLE articles ADD COLUMN {col_name} {col_def}"))
    start_scheduler()
    asyncio.create_task(trigger_initial_ingestion())
    yield
    stop_scheduler()


app = FastAPI(
    title="NEWSROOM 24/7 Broadcast API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check(db: Session = Depends(get_db)):
    providers = [
        {
            "provider": p.provider,
            "status": p.status,
            "last_success_at": p.last_success_at.isoformat() if p.last_success_at else None,
            "consecutive_failures": p.consecutive_failures,
        }
        for p in db.query(ProviderHealth).all()
    ]
    return {"status": "ok", "service": "newsroom-24-7", "providers": providers}


@app.get("/api/broadcast")
def get_broadcast(
    lang: str = Query("all", pattern="^(all|en|ta)$"),
    db: Session = Depends(get_db),
):
    return build_broadcast_snapshot(db, language=lang)


@app.get("/api/stream")
async def stream_broadcast():
    queue = broadcaster.subscribe()
    return StreamingResponse(
        broadcaster.stream(queue),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/api/image-diagnostics")
def get_image_diagnostics(limit: int = Query(50, ge=1, le=200), db: Session = Depends(get_db)):
    from app.models import Article
    from sqlalchemy import func

    total = db.query(func.count(Article.id)).scalar() or 0
    with_img = db.query(func.count(Article.id)).filter(Article.image_url.isnot(None), Article.image_url != "").scalar() or 0
    pct = round((with_img / total) * 100, 1) if total > 0 else 0.0

    rows = db.query(Article).order_by(Article.fetched_at.desc()).limit(limit).all()
    return {
        "summary": {
            "total_articles": total,
            "with_image": with_img,
            "missing_image": total - with_img,
            "coverage_percent": pct,
        },
        "articles": [
            {
                "id": r.id,
                "title": r.title,
                "source": r.source,
                "image_url": r.image_url,
                "image_source": r.image_source,
                "image_type": r.image_type,
                "image_status": r.image_status,
                "last_updated_at": r.last_updated_at.isoformat() if r.last_updated_at else None,
            }
            for r in rows
        ],
    }


@app.get("/api/region-diagnostics")
def get_region_diagnostics(db: Session = Depends(get_db)):
    from app.models import Article
    from sqlalchemy import func

    regions = {}
    for region in ("tamil_nadu", "india", "international"):
        q = db.query(Article).filter(Article.region == region)
        total = q.count()
        en_cnt = q.filter(Article.language == "en").count()
        ta_cnt = q.filter(Article.language == "ta").count()
        with_img = q.filter(Article.image_url.isnot(None), Article.image_url != "").count()
        regions[region] = {
            "total": total,
            "english_sources": en_cnt,
            "tamil_sources": ta_cnt,
            "with_image": with_img,
            "missing_image": total - with_img,
            "image_coverage_percent": round((with_img / total) * 100, 1) if total else 0.0,
        }
    return {"regions": regions}


@app.get("/api/tts")
async def synthesize_tts(
    text: str = Query(..., min_length=1, max_length=600),
    lang: str = Query("ta", pattern="^(ta|en)$"),
):
    import edge_tts

    voice = "ta-IN-PallaviNeural" if lang == "ta" else "en-IN-NeerjaNeural"
    communicate = edge_tts.Communicate(text=text, voice=voice)

    async def audio_stream():
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                yield chunk["data"]

    return StreamingResponse(audio_stream(), media_type="audio/mpeg")


@app.get("/api/logs")
def get_recent_logs(limit: int = Query(20, ge=1, le=100), db: Session = Depends(get_db)):
    logs = db.query(IngestionLog).order_by(IngestionLog.created_at.desc()).limit(limit).all()
    return [
        {
            "id": l.id,
            "provider": l.provider,
            "status": l.status,
            "articles_fetched": l.articles_fetched,
            "articles_inserted": l.articles_inserted,
            "duration_ms": l.duration_ms,
            "error_message": l.error_message,
            "created_at": l.created_at.isoformat(),
        }
        for l in logs
    ]
