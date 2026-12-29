import logging
import time
from datetime import datetime, timedelta, timezone
from typing import Dict, List

from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.engine.classifier import classify_article
from app.engine.cross_lang_matcher import find_best_cross_lang_image
from app.engine.deduplicator import find_matching_cluster, title_fingerprint
from app.engine.translator import translate_en_to_ta_cached
from app.engine.ranker import calculate_priority_and_breaking
from app.models import (
    Article,
    BreakingNewsEvent,
    IngestionLog,
    ProviderHealth,
    Publisher,
    StoryCluster,
)
from app.providers.base import BaseProvider, canonicalize_url
from app.schemas import BroadcastSnapshot, NormalizedArticle

logger = logging.getLogger(__name__)


def _get_or_create_publisher(db: Session, name: str) -> Publisher:
    pub = db.query(Publisher).filter(Publisher.name == name).first()
    if not pub:
        pub = Publisher(name=name[:200])
        db.add(pub)
        db.flush()
    return pub


def _article_to_schema(
    a: Article,
    db: Session | None = None,
    cross_lang_pool: List[Article] | None = None,
    display_lang: str = "all",
) -> NormalizedArticle:
    source_count = a.cluster.source_count if a.cluster else 1
    img_url = a.image_url
    img_source = a.image_source
    img_type = a.image_type or ("publisher_photo" if img_url else "placeholder")
    img_verified = bool(a.image_verified)
    img_status = a.image_status or ("available" if img_url else "missing")
    provenance: dict = {}

    # 1. If this exact article has no image, check the SAME verified story cluster
    if not img_url and a.cluster_id and db is not None:
        sibling = (
            db.query(Article)
            .filter(
                Article.cluster_id == a.cluster_id,
                Article.id != a.id,
                Article.image_url.isnot(None),
                Article.image_url != "",
            )
            .first()
        )
        if sibling and sibling.image_url:
            img_url = sibling.image_url
            img_source = f"{sibling.image_source or sibling.source} (same story cluster)"
            img_type = sibling.image_type or "publisher_photo"
            img_verified = bool(sibling.image_verified)
            img_status = "enriched"
            provenance = {
                "image_origin_article_id": sibling.id,
                "image_origin_publisher": sibling.source,
                "image_origin_article_url": sibling.source_url,
                "image_match_type": "same_cluster",
                "image_match_confidence": 0.96,
                "image_attribution": f"Photo via {sibling.source} (same event)",
                "image_usage_status": "permitted",
            }

    # 2. Cross-language HIGH-confidence exact-event enrichment (Tamil <-> English)
    if not img_url and cross_lang_pool:
        opposite = [c for c in cross_lang_pool if c.language != a.language]
        match = find_best_cross_lang_image(a, opposite)
        if match:
            img_url = match["image_url"]
            img_source = match["image_attribution"]
            img_type = "publisher_photo"
            img_verified = True
            img_status = "enriched"
            provenance = {
                "image_origin_article_id": match["image_origin_article_id"],
                "image_origin_publisher": match["image_origin_publisher"],
                "image_origin_article_url": match["image_origin_article_url"],
                "image_match_type": match["image_match_type"],
                "image_match_confidence": match["image_match_confidence"],
                "image_attribution": match["image_attribution"],
                "image_usage_status": match["image_usage_status"],
            }

    display_title = a.title
    orig_title = a.title
    trans_title = None
    trans_status = "original"

    if display_lang == "ta" and a.language == "en":
        trans_title, trans_status = translate_en_to_ta_cached(a.title)
        display_title = trans_title

    return NormalizedArticle(
        id=a.id,
        title=display_title,
        original_title=orig_title,
        translated_title=trans_title,
        translation_status=trans_status,
        description=a.description,
        source=a.source,
        source_url=a.source_url,
        image_url=img_url,
        image_source=img_source,
        image_type=img_type,
        image_verified=img_verified,
        image_status=img_status,
        **provenance,
        published_at=a.published_at,
        fetched_at=a.fetched_at,
        language=a.language,
        region=a.region,
        district=a.district,
        category=a.category,
        priority_score=a.priority_score,
        is_breaking=a.is_breaking,
        verification_status=a.verification_status,
        provider=a.provider,
        source_count=source_count,
    )


async def run_provider_ingestion(provider: BaseProvider) -> int:
    start = time.monotonic()
    db = SessionLocal()
    now = datetime.now(timezone.utc)
    fetched = 0
    inserted = 0
    error_msg = None
    status = "ok"

    try:
        health = db.query(ProviderHealth).filter(ProviderHealth.provider == provider.name).first()
        if not health:
            health = ProviderHealth(
                provider=provider.name,
                status="unconfigured" if not provider.is_configured() else "healthy",
                freshness_note=provider.freshness_note,
            )
            db.add(health)
            db.flush()

        health.last_attempt_at = now
        health.freshness_note = provider.freshness_note

        if not provider.is_configured():
            health.status = "unconfigured"
            db.commit()
            return 0

        items = await provider.fetch()
        fetched = len(items)

        # Load recent clusters for duplicate detection (last 48 hours)
        cutoff = now - timedelta(hours=48)
        recent_clusters = [
            (c.id, c.canonical_title)
            for c in db.query(StoryCluster)
            .filter(StoryCluster.last_updated_at >= cutoff)
            .order_by(desc(StoryCluster.last_updated_at))
            .limit(400)
            .all()
        ]

        for item in items:
            c_url = canonicalize_url(item.source_url)
            existing = db.query(Article).filter(Article.canonical_url == c_url).first()
            if existing:
                if not existing.image_url and item.image_url:
                    existing.image_url = item.image_url
                    existing.image_source = item.image_source or item.source
                    existing.image_type = item.image_type or "publisher_photo"
                    existing.image_verified = True
                    existing.image_status = "resolved"
                    existing.last_updated_at = now
                    inserted += 1
                continue

            region, district, category = classify_article(item.title, item.description, item.region)
            pub = _get_or_create_publisher(db, item.source)

            cluster_id = find_matching_cluster(item.title, recent_clusters)
            if cluster_id is None:
                fp = title_fingerprint(item.title)
                cluster = db.query(StoryCluster).filter(StoryCluster.fingerprint == fp).first()
                if not cluster:
                    cluster = StoryCluster(
                        canonical_title=item.title,
                        fingerprint=fp,
                        region=region,
                        category=category,
                        source_count=1,
                        max_priority=0.0,
                        first_seen_at=now,
                        last_updated_at=now,
                    )
                    db.add(cluster)
                    db.flush()
                    recent_clusters.insert(0, (cluster.id, cluster.canonical_title))
                else:
                    cluster.source_count += 1
                    cluster.last_updated_at = now
                cluster_id = cluster.id
            else:
                cluster = db.query(StoryCluster).filter(StoryCluster.id == cluster_id).first()
                if cluster:
                    # Only increment if this is a distinct publisher
                    has_same_source = (
                        db.query(Article)
                        .filter(Article.cluster_id == cluster.id, Article.source == item.source)
                        .first()
                        is not None
                    )
                    if not has_same_source:
                        cluster.source_count += 1
                    cluster.last_updated_at = now

            source_count = cluster.source_count if cluster else 1
            priority, is_breaking, verification = calculate_priority_and_breaking(
                title=item.title,
                description=item.description,
                published_at=item.published_at,
                region=region,
                district=district,
                category=category,
                source_count=source_count,
            )

            if cluster and priority > cluster.max_priority:
                cluster.max_priority = priority

            article = Article(
                id=item.id,
                title=item.title,
                description=item.description,
                source=item.source,
                source_url=item.source_url,
                canonical_url=c_url,
                image_url=item.image_url,
                image_source=item.image_source or (item.source if item.image_url else None),
                image_type=item.image_type or ("publisher_photo" if item.image_url else "placeholder"),
                image_verified=bool(item.image_verified or item.image_url),
                image_status=item.image_status or ("resolved" if item.image_url else "missing"),
                published_at=item.published_at,
                fetched_at=now,
                last_updated_at=now,
                language=item.language,
                region=region,
                district=district,
                category=category,
                priority_score=priority,
                is_breaking=is_breaking,
                verification_status=verification,
                provider=provider.name,
                publisher_id=pub.id,
                cluster_id=cluster_id,
            )
            db.add(article)
            db.flush()
            inserted += 1

            if is_breaking:
                db.add(
                    BreakingNewsEvent(
                        article_id=article.id,
                        cluster_id=cluster_id,
                        headline=article.title,
                        status="active",
                        severity="breaking" if source_count >= 2 else "developing",
                        expires_at=now + timedelta(hours=4),
                    )
                )

        # Expire old breaking events
        db.query(BreakingNewsEvent).filter(
            BreakingNewsEvent.status == "active",
            BreakingNewsEvent.expires_at < now,
        ).update({"status": "expired"})

        health.status = "healthy" if fetched > 0 else "degraded"
        health.consecutive_failures = 0
        if fetched > 0:
            health.last_success_at = now
        health.last_error = None
        db.commit()

    except Exception as exc:
        db.rollback()
        status = "error"
        error_msg = str(exc)[:500]
        logger.exception("Ingestion error for provider %s: %s", provider.name, exc)
        health = db.query(ProviderHealth).filter(ProviderHealth.provider == provider.name).first()
        if health:
            health.consecutive_failures += 1
            health.status = "down" if health.consecutive_failures >= 3 else "degraded"
            health.last_error = error_msg
            db.commit()
    finally:
        duration_ms = int((time.monotonic() - start) * 1000)
        try:
            db.add(
                IngestionLog(
                    provider=provider.name,
                    status=status,
                    articles_fetched=fetched,
                    articles_inserted=inserted,
                    duration_ms=duration_ms,
                    error_message=error_msg,
                )
            )
            db.commit()
        except Exception:
            db.rollback()
        db.close()

    return inserted


def build_broadcast_snapshot(db: Session, language: str = "all") -> BroadcastSnapshot:
    now = datetime.now(timezone.utc)
    base_q = db.query(Article)
    # In Tamil mode, KEEP English articles for India, World, Biz/Tech, and TN regional coverage
    # and translate their headlines into Tamil (never drop India Live / World Live to 0 LIVE!).
    if language == "en":
        base_q = base_q.filter(Article.language == "en")

    # Breaking news (strictly recent & flagged)
    breaking_rows = (
        base_q.filter(Article.is_breaking.is_(True))
        .order_by(desc(Article.priority_score), desc(Article.published_at))
        .limit(8)
        .all()
    )

    # Pool of recent articles with verified images for cross-language enrichment
    cross_lang_pool = (
        db.query(Article)
        .filter(Article.image_url.isnot(None), Article.image_url != "")
        .order_by(desc(Article.published_at))
        .limit(120)
        .all()
    )

    # Deduplicate by cluster_id for display
    def unique_by_cluster(rows: List[Article], limit: int) -> List[NormalizedArticle]:
        seen_clusters = set()
        out: List[NormalizedArticle] = []
        for row in rows:
            if row.cluster_id and row.cluster_id in seen_clusters:
                continue
            if row.cluster_id:
                seen_clusters.add(row.cluster_id)
            out.append(_article_to_schema(row, db, cross_lang_pool, display_lang=language))
            if len(out) >= limit:
                break
        return out

    tn_rows = (
        base_q.filter(Article.region == "tamil_nadu")
        .order_by(desc(Article.priority_score), desc(Article.published_at))
        .limit(60)
        .all()
    )
    india_rows = (
        base_q.filter(Article.region == "india")
        .order_by(desc(Article.priority_score), desc(Article.published_at))
        .limit(40)
        .all()
    )
    world_rows = (
        base_q.filter(Article.region == "international")
        .order_by(desc(Article.priority_score), desc(Article.published_at))
        .limit(40)
        .all()
    )
    biz_tech_rows = (
        base_q.filter(Article.category.in_(["business", "technology", "science"]))
        .order_by(desc(Article.priority_score), desc(Article.published_at))
        .limit(40)
        .all()
    )

    tn = unique_by_cluster(tn_rows, 20)
    india = unique_by_cluster(india_rows, 15)
    world = unique_by_cluster(world_rows, 15)
    biz_tech = unique_by_cluster(biz_tech_rows, 15)

    # Featured centerpiece rotation: ~70% TN / ~20% India / ~10% World
    # Prefer stories with verified editorial photographs so the main stage is visually rich
    featured_pool = tn[:10] + india[:4] + world[:3]
    featured_with_img = [x for x in featured_pool if x.image_url]
    featured_without_img = [x for x in featured_pool if not x.image_url]
    featured_with_img.sort(key=lambda x: x.priority_score, reverse=True)
    featured_without_img.sort(key=lambda x: x.priority_score, reverse=True)
    featured: List[NormalizedArticle] = (featured_with_img + featured_without_img)[:12]

    # Ticker: unique mix across all regions, prioritizing imaged stories first for the Visual Wall
    ticker_ids = set()
    ticker: List[NormalizedArticle] = []
    for item in (tn[:16] + india[:8] + world[:6] + biz_tech[:6]):
        if item.id not in ticker_ids:
            ticker_ids.add(item.id)
            ticker.append(item)
    ticker.sort(key=lambda x: (1 if x.image_url else 0, x.priority_score), reverse=True)

    # Provider health
    providers = [
        {
            "provider": p.provider,
            "status": p.status,
            "consecutive_failures": p.consecutive_failures,
            "last_success_at": p.last_success_at.isoformat() if p.last_success_at else None,
            "last_error": p.last_error,
            "freshness_note": p.freshness_note,
        }
        for p in db.query(ProviderHealth).all()
    ]

    last_log = (
        db.query(IngestionLog)
        .filter(IngestionLog.status == "ok")
        .order_by(desc(IngestionLog.created_at))
        .first()
    )
    total_articles = db.query(Article).count()
    last_hour = now - timedelta(hours=1)
    new_last_hour = db.query(Article).filter(Article.fetched_at >= last_hour).count()

    return BroadcastSnapshot(
        breaking=unique_by_cluster(breaking_rows, 6),
        featured=featured[:12],
        ticker=ticker[:28],
        streams={
            "tamil_nadu": tn[:12],
            "india": india[:12],
            "world": world[:12],
            "biz_tech": biz_tech[:12],
        },
        stats={
            "total_articles": total_articles,
            "new_last_hour": new_last_hour,
            "last_sync_at": last_log.created_at.isoformat() if last_log else None,
            "tn_count": len(tn),
            "india_count": len(india),
            "world_count": len(world),
        },
        providers=providers,
        generated_at=now,
    )
