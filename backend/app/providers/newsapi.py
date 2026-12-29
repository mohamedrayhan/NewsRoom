import logging
from datetime import datetime, timezone
from typing import List

import httpx
from dateutil import parser as date_parser

from app.config import get_settings
from app.providers.base import BaseProvider, make_article_id
from app.schemas import NormalizedArticle

logger = logging.getLogger(__name__)


class NewsAPIProvider(BaseProvider):
    name = "newsapi"
    freshness_note = "NewsAPI Developer plan has a 24-hour delay and is for dev/testing only."

    def __init__(self):
        self.settings = get_settings()

    def is_configured(self) -> bool:
        return bool(self.settings.newsapi_api_key)

    async def fetch(self) -> List[NormalizedArticle]:
        if not self.is_configured():
            return []

        articles: List[NormalizedArticle] = []
        now = datetime.now(timezone.utc)
        headers = {"X-Api-Key": self.settings.newsapi_api_key}
        queries = [
            ("https://newsapi.org/v2/everything", {"q": "Tamil Nadu OR Chennai", "language": "en", "pageSize": 10, "sortBy": "publishedAt"}, "tamil_nadu"),
            ("https://newsapi.org/v2/top-headlines", {"country": "in", "pageSize": 10}, "india"),
        ]

        async with httpx.AsyncClient(timeout=self.settings.request_timeout_seconds) as client:
            for url, params, region in queries:
                try:
                    resp = await client.get(url, params=params, headers=headers)
                    resp.raise_for_status()
                    data = resp.json()
                    for item in data.get("articles", []):
                        link = item.get("url")
                        title = item.get("title")
                        if not link or not title or title == "[Removed]":
                            continue
                        pub_raw = item.get("publishedAt")
                        pub_dt = date_parser.parse(pub_raw).astimezone(timezone.utc) if pub_raw else now
                        articles.append(
                            NormalizedArticle(
                                id=make_article_id(link),
                                title=title.strip(),
                                description=(item.get("description") or "").strip() or None,
                                source=(item.get("source") or {}).get("name") or "NewsAPI",
                                source_url=link,
                                image_url=item.get("urlToImage"),
                                published_at=pub_dt,
                                fetched_at=now,
                                language="en",
                                region=region,
                                category="general",
                                priority_score=0.0,
                                is_breaking=False,
                                verification_status="single_source",
                                provider=self.name,
                            )
                        )
                except Exception as exc:
                    logger.warning("NewsAPI query failed [%s]: %s", region, exc)
        return articles
