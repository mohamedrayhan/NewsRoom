import logging
from apscheduler.schedulers.asyncio import AsyncIOScheduler

from app.config import get_settings
from app.database import SessionLocal
from app.engine.pipeline import build_broadcast_snapshot, run_provider_ingestion
from app.providers.gnews import GNewsProvider
from app.providers.guardian import GuardianProvider
from app.providers.newsapi import NewsAPIProvider
from app.providers.rss import RSSProvider
from app.sse import broadcaster

logger = logging.getLogger(__name__)

scheduler = AsyncIOScheduler()
rss_provider = RSSProvider()
gnews_provider = GNewsProvider()
newsapi_provider = NewsAPIProvider()
guardian_provider = GuardianProvider()


async def _poll_and_notify(provider) -> None:
    inserted = await run_provider_ingestion(provider)
    if inserted > 0:
        db = SessionLocal()
        try:
            snapshot = build_broadcast_snapshot(db)
            await broadcaster.broadcast("snapshot", snapshot.model_dump(mode="json"))
        finally:
            db.close()


async def trigger_initial_ingestion() -> None:
    for provider in (rss_provider, guardian_provider, gnews_provider, newsapi_provider):
        try:
            await _poll_and_notify(provider)
        except Exception as exc:
            logger.warning("Initial ingestion failed for %s: %s", provider.name, exc)


def start_scheduler() -> None:
    settings = get_settings()
    scheduler.add_job(
        _poll_and_notify, "interval",
        seconds=settings.rss_poll_interval_seconds,
        args=[rss_provider],
        id="poll_rss", replace_existing=True, max_instances=1,
    )
    scheduler.add_job(
        _poll_and_notify, "interval",
        seconds=settings.gnews_poll_interval_seconds,
        args=[gnews_provider],
        id="poll_gnews", replace_existing=True, max_instances=1,
    )
    scheduler.add_job(
        _poll_and_notify, "interval",
        seconds=settings.newsapi_poll_interval_seconds,
        args=[newsapi_provider],
        id="poll_newsapi", replace_existing=True, max_instances=1,
    )
    scheduler.add_job(
        _poll_and_notify, "interval",
        seconds=settings.guardian_poll_interval_seconds,
        args=[guardian_provider],
        id="poll_guardian", replace_existing=True, max_instances=1,
    )
    scheduler.start()
    logger.info("Background ingestion scheduler started.")


def stop_scheduler() -> None:
    if scheduler.running:
        scheduler.shutdown(wait=False)
        logger.info("Background ingestion scheduler stopped.")
