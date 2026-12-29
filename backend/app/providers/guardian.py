import logging
from datetime import datetime, timezone
from typing import List

import httpx
from dateutil import parser as date_parser

from app.config import get_settings
from app.providers.base import BaseProvider, make_article_id
from app.schemas import NormalizedArticle

logger = logging.getLogger(__name__)


class GuardianProvider(BaseProvider):
    name = "guardian"
    freshness_note = "The Guardian Open Platform API (live world/technology/science reporting)."

    def __init__(self):
        self.settings = get_settings()

    def is_configured(self) -> bool:
        return bool(self.settings.guardian_api_key)

    async def fetch(self) -> List[NormalizedArticle]:
        if not self.is_configured():
            return []

        articles: List[NormalizedArticle] = []
        now = datetime.now(timezone.utc)
        params = {
            "api-key": self.settings.guardian_api_key,
            "section": "world|technology|science|business",
            "page-size": 15,
            "show-fields": "trailText,thumbnail",
            "order-by": "newest",
        }

        async with httpx.AsyncClient(timeout=self.settings.request_timeout_seconds) as client:
            try:
                resp = await client.get("https://content.guardianapis.com/search", params=params)
                resp.raise_for_status()
                data = resp.json()
                for item in data.get("response", {}).get("results", []):
                    link = item.get("webUrl")
                    title = item.get("webTitle")
                    if not link or not title:
                        continue
                    fields = item.get("fields") or {}
                    pub_raw = item.get("webPublicationDate")
                    pub_dt = date_parser.parse(pub_raw).astimezone(timezone.utc) if pub_raw else now
                    articles.append(
                        NormalizedArticle(
                            id=make_article_id(link),
                            title=title.strip(),
                            description=(fields.get("trailText") or "").strip() or None,
                            source="The Guardian",
                            source_url=link,
                            image_url=fields.get("thumbnail"),
                            published_at=pub_dt,
                            fetched_at=now,
                            language="en",
                            region="international",
                            category=(item.get("sectionId") or "international").lower(),
                            priority_score=0.0,
                            is_breaking=False,
                            verification_status="single_source",
                            provider=self.name,
                        )
                    )
            except Exception as exc:
                logger.warning("Guardian API failed: %s", exc)
        return articles
