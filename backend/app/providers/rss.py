import asyncio
import html
import logging
import re
from datetime import datetime, timezone
from typing import List, Optional

import feedparser
import httpx
from dateutil import parser as date_parser

from app.config import get_settings
from app.providers.base import BaseProvider, make_article_id
from app.schemas import NormalizedArticle

logger = logging.getLogger(__name__)

# Validated public RSS feeds prioritizing Tamil Nadu, India, and World
RSS_FEEDS = [
    {
        "name": "Google News Tamil Nadu",
        "url": "https://news.google.com/rss/search?q=Tamil+Nadu&hl=en-IN&gl=IN&ceid=IN:en",
        "region": "tamil_nadu",
        "language": "en",
    },
    {
        "name": "Google News Chennai",
        "url": "https://news.google.com/rss/search?q=Chennai&hl=en-IN&gl=IN&ceid=IN:en",
        "region": "tamil_nadu",
        "language": "en",
    },
    {
        "name": "Google News Tirunelveli",
        "url": "https://news.google.com/rss/search?q=Tirunelveli&hl=en-IN&gl=IN&ceid=IN:en",
        "region": "tamil_nadu",
        "language": "en",
    },
    {
        "name": "Google News Tamil",
        "url": "https://news.google.com/rss?hl=ta&gl=IN&ceid=IN:ta",
        "region": "tamil_nadu",
        "language": "ta",
    },
    {
        "name": "BBC Tamil",
        "url": "https://feeds.bbci.co.uk/tamil/rss.xml",
        "region": "tamil_nadu",
        "language": "ta",
    },
    {
        "name": "Google News Tamil India",
        "url": "https://news.google.com/rss/headlines/section/topic/NATION?hl=ta&gl=IN&ceid=IN:ta",
        "region": "india",
        "language": "ta",
    },
    {
        "name": "Google News Tamil World",
        "url": "https://news.google.com/rss/headlines/section/topic/WORLD?hl=ta&gl=IN&ceid=IN:ta",
        "region": "international",
        "language": "ta",
    },
    {
        "name": "Google News Tamil Tech",
        "url": "https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=ta&gl=IN&ceid=IN:ta",
        "region": "india",
        "language": "ta",
    },
    {
        "name": "The Hindu",
        "url": "https://www.thehindu.com/feeder/default.rss",
        "region": "india",
        "language": "en",
    },
    {
        "name": "Indian Express Chennai",
        "url": "https://indianexpress.com/section/cities/chennai/feed/",
        "region": "tamil_nadu",
        "language": "en",
    },
    {
        "name": "BBC World",
        "url": "https://feeds.bbci.co.uk/news/world/rss.xml",
        "region": "international",
        "language": "en",
    },
]

HTML_TAG_RE = re.compile(r"<[^>]+>")
IMG_SRC_RE = re.compile(r'<img[^>]+src=["\'](https?://[^"\']+)["\']', re.IGNORECASE)
OG_IMAGE_RE = re.compile(
    r'<meta[^>]+(?:property|name)=["\'](?:og:image|twitter:image)["\'][^>]+content=["\'](https?://[^"\']+)["\']',
    re.IGNORECASE,
)
OG_IMAGE_REV_RE = re.compile(
    r'<meta[^>]+content=["\'](https?://[^"\']+)["\'][^>]+(?:property|name)=["\'](?:og:image|twitter:image)["\']',
    re.IGNORECASE,
)


_DECODED_URL_CACHE: dict[str, Optional[str]] = {}

try:
    from googlenewsdecoder import gnewsdecoder as _gnewsdecoder  # type: ignore
except Exception:
    _gnewsdecoder = None


def _resolve_gnews_url(url: str) -> Optional[str]:
    if "news.google.com" not in url:
        return url
    if url in _DECODED_URL_CACHE:
        return _DECODED_URL_CACHE[url]
    if _gnewsdecoder is None:
        return None
    try:
        res = _gnewsdecoder(url, interval=0.2)
        decoded = (
            res.get("decoded_url")
            if isinstance(res, dict) and (res.get("success") or res.get("status"))
            else None
        )
        _DECODED_URL_CACHE[url] = decoded
        return decoded
    except Exception:
        _DECODED_URL_CACHE[url] = None
        return None


async def _fetch_og_image(client: httpx.AsyncClient, url: str) -> Optional[str]:
    target_url = await asyncio.to_thread(_resolve_gnews_url, url)
    if not target_url or "news.google.com" in target_url:
        return None
    try:
        resp = await client.get(
            target_url,
            timeout=8.0,
            headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            },
        )
        if resp.status_code != 200 or "text/html" not in resp.headers.get("content-type", "").lower():
            return None
        # Search full HTML (some Tamil sites like DinaMani & Thanthi TV are 500KB+ with large inline styles/scripts)
        m = OG_IMAGE_RE.search(resp.text) or OG_IMAGE_REV_RE.search(resp.text)
        if m:
            img = html.unescape(m.group(1)).strip()
            if not any(bad in img.lower() for bad in ("favicon", "pixel", "1x1", "spacer", "blank.gif")):
                return img
    except Exception:
        return None
    return None


def _extract_image_url(entry) -> Optional[str]:
    # 1. media:content
    for media in entry.get("media_content") or []:
        url = media.get("url") if isinstance(media, dict) else None
        if url and str(url).startswith(("http://", "https://")):
            return str(url).strip()

    # 2. media:thumbnail
    for thumb in entry.get("media_thumbnail") or []:
        url = thumb.get("url") if isinstance(thumb, dict) else None
        if url and str(url).startswith(("http://", "https://")):
            return str(url).strip()

    # 3. enclosures
    for enc in entry.get("enclosures") or []:
        if not isinstance(enc, dict):
            continue
        mime = str(enc.get("type") or "").lower()
        href = enc.get("href") or enc.get("url")
        if href and ("image" in mime or re.search(r"\.(jpe?g|png|webp|avif)(\?|$)", str(href), re.I)):
            return str(href).strip()

    # 4. inline <img> in summary/description/content
    candidates = [entry.get("summary") or "", entry.get("description") or ""]
    for c in entry.get("content") or []:
        if isinstance(c, dict) and c.get("value"):
            candidates.append(c["value"])
    for raw in candidates:
        m = IMG_SRC_RE.search(str(raw))
        if m:
            url = m.group(1).strip()
            if not any(bad in url.lower() for bad in ("pixel", "tracker", "1x1", "spacer")):
                return url

    return None


def _clean_text(raw: Optional[str]) -> Optional[str]:
    if not raw:
        return None
    text = HTML_TAG_RE.sub(" ", raw)
    text = html.unescape(text)
    text = re.sub(r"\s+", " ", text).strip()
    return text[:400] if text else None


def _parse_pub_date(entry) -> datetime:
    for field in ("published", "updated", "created"):
        val = entry.get(field)
        if val:
            try:
                dt = date_parser.parse(val)
                if dt.tzinfo is None:
                    dt = dt.replace(tzinfo=timezone.utc)
                return dt.astimezone(timezone.utc)
            except Exception:
                continue
    return datetime.now(timezone.utc)


def _extract_source_and_title(raw_title: str, feed_name: str, entry) -> tuple[str, str]:
    title = _clean_text(raw_title) or ""
    source = feed_name
    if entry.get("source") and isinstance(entry.get("source"), dict):
        src_title = entry["source"].get("title")
        if src_title:
            source = str(src_title).strip()
    elif " - " in title and feed_name.startswith("Google News"):
        parts = title.rsplit(" - ", 1)
        if len(parts) == 2 and len(parts[1]) < 60:
            title, source = parts[0].strip(), parts[1].strip()
    return title, source


class RSSProvider(BaseProvider):
    name = "rss"
    freshness_note = "Publisher RSS & Google News RSS (near real-time, typically 2-5 min poll)"

    def __init__(self):
        self.settings = get_settings()

    async def _fetch_feed(self, client: httpx.AsyncClient, feed: dict) -> List[NormalizedArticle]:
        articles: List[NormalizedArticle] = []
        now = datetime.now(timezone.utc)
        try:
            resp = await client.get(
                feed["url"],
                headers={"User-Agent": "Newsroom247Bot/1.0 (+https://example.org/newsroom)"},
            )
            resp.raise_for_status()
            parsed = feedparser.parse(resp.text)
            for entry in parsed.entries[:30]:
                link = entry.get("link")
                raw_title = entry.get("title")
                if not link or not raw_title:
                    continue
                title, source = _extract_source_and_title(raw_title, feed["name"], entry)
                if not title:
                    continue
                desc = _clean_text(entry.get("summary") or entry.get("description"))
                if desc and desc.lower() == title.lower():
                    desc = None
                pub_dt = _parse_pub_date(entry)
                img_url = _extract_image_url(entry)
                img_src = source if img_url else None
                if not img_url:
                    img_url = await _fetch_og_image(client, link)
                    if img_url:
                        img_src = f"{source} (og:image)"
                logger.debug(
                    "RSS IMAGE | title=%s | url=%s | source=%s | status=%s",
                    title[:60], img_url, img_src, "resolved" if img_url else "missing",
                )
                articles.append(
                    NormalizedArticle(
                        id=make_article_id(link),
                        title=title,
                        description=desc,
                        source=source,
                        source_url=link,
                        image_url=img_url,
                        image_source=img_src,
                        image_type="publisher_photo" if img_url else "placeholder",
                        image_verified=bool(img_url),
                        image_status="resolved" if img_url else "missing",
                        published_at=pub_dt,
                        fetched_at=now,
                        language=feed["language"],
                        region=feed["region"],
                        category="general",
                        priority_score=0.0,
                        is_breaking=False,
                        verification_status="single_source",
                        provider=self.name,
                    )
                )
        except Exception as exc:
            logger.warning("RSS feed failed [%s]: %s", feed["name"], exc)
        return articles

    async def fetch(self) -> List[NormalizedArticle]:
        async with httpx.AsyncClient(
            timeout=self.settings.request_timeout_seconds,
            follow_redirects=True,
        ) as client:
            results = await asyncio.gather(
                *(self._fetch_feed(client, feed) for feed in RSS_FEEDS),
                return_exceptions=False,
            )
        merged: List[NormalizedArticle] = []
        for batch in results:
            merged.extend(batch)
        return merged
