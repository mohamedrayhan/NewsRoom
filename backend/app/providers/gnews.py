import logging
from datetime import datetime, timezone
from typing import List

import httpx
from dateutil import parser as date_parser

from app.config import get_settings
from app.providers.base import BaseProvider, make_article_id
from app.schemas import NormalizedArticle

logger = logging.getLogger(__name__)


class GNewsProvider(BaseProvider):
    name = "gnews"
    freshness_note = "GNews free plan has a 12-hour content delay; upgrade for real-time."

    def __init__(self):
        self.settings = get_settings()

    def is_configured(self) -> bool:
        return bool(self.settings.gnews_api_key)

    async def fetch(self) -> List[NormalizedArticle]:
        if not self.is_configured():
            return []

        articles: List[NormalizedArticle] = []
        now = datetime.now(timezone.utc)
        queries = [
            ("https://gnews.io/api/v4/search", {"q": "Tamil Nadu", "lang": "en", "country": "in", "max": 10}, "tamil_nadu", "en"),
            ("https://gnews.io/api/v4/top-headlines", {"category": "general", "lang": "en", "country": "in", "max": 10}, "india", "en"),
            ("https://gnews.io/api/v4/top-headlines", {"category": "world", "lang": "en", "max": 5}, "international", "en"),
        ]

        async with httpx.AsyncClient(timeout=self.settings.request_timeout_seconds) as client:
            for url, params, region, lang in queries:
                try:
                    params_with_key = {**params, "apikey": self.settings.gnews_api_key}
                    resp = await client.get(url, params=params_with_key)
                    resp.raise_for_status()
                    data = resp.json()
                    for item in data.get("articles", []):
                        link = item.get("url")
                        title = item.get("title")
                        if not link or not title:
                            continue
                        pub_raw = item.get("publishedAt")
                        pub_dt = date_parser.parse(pub_raw).astimezone(timezone.utc) if pub_raw else now
                        articles.append(
                            NormalizedArticle(
                                id=make_article_id(link),
                                title=title.strip(),
                                description=(item.get("description") or "").strip() or None,
                                source=(item.get("source") or {}).get("name") or "GNews",
                                source_url=link,
                                image_url=item.get("image"),
                                published_at=pub_dt,
                                fetched_at=now,
                                language=lang,
                                region=region,
                                category="general",
                                priority_score=0.0,
                                is_breaking=False,
                                verification_status="single_source",
                                provider=self.name,
                            )
                        )
                except Exception as exc:
                    logger.warning("GNews query failed [%s]: %s", region, exc)
        return articles
