from abc import ABC, abstractmethod
from typing import List
import hashlib
from urllib.parse import urlparse, urlunparse, parse_qsl, urlencode

from app.schemas import NormalizedArticle


TRACKING_PARAMS = {
    "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
    "fbclid", "gclid", "mc_cid", "mc_eid", "ref", "source", "oc",
}


def canonicalize_url(url: str) -> str:
    try:
        parsed = urlparse(url.strip())
        query_items = [
            (k, v) for k, v in parse_qsl(parsed.query)
            if k.lower() not in TRACKING_PARAMS
        ]
        clean = parsed._replace(
            scheme=parsed.scheme.lower() or "https",
            netloc=parsed.netloc.lower(),
            query=urlencode(query_items),
            fragment="",
        )
        return urlunparse(clean)[:1024]
    except Exception:
        return url.strip()[:1024]


def make_article_id(url: str) -> str:
    return hashlib.sha256(canonicalize_url(url).encode("utf-8")).hexdigest()[:32]


class BaseProvider(ABC):
    name: str = "base"
    freshness_note: str = "Standard feed"

    @abstractmethod
    async def fetch(self) -> List[NormalizedArticle]:
        """Fetch and normalize articles from the provider."""
        raise NotImplementedError

    def is_configured(self) -> bool:
        return True
