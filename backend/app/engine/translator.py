"""Cached English -> Tamil headline translator with graceful fallback."""

import logging
from typing import Dict, Tuple

import httpx

logger = logging.getLogger(__name__)

# In-memory cache so the same headline is never re-translated on every refresh
_TRANSLATION_CACHE: Dict[str, str] = {}

TRANSLATE_URL = "https://translate.googleapis.com/translate_a/single"


def translate_en_to_ta_cached(text: str) -> Tuple[str, str]:
    """
    Returns (translated_text, status) where status is 'translated' or 'fallback_original'.
    Never throws and never blocks an article from appearing in the broadcast.
    """
    if not text or not text.strip():
        return text, "skipped"

    key = text.strip()
    if key in _TRANSLATION_CACHE:
        return _TRANSLATION_CACHE[key], "translated"

    # Skip if already contains Tamil Unicode block
    if any("\u0B80" <= ch <= "\u0BFF" for ch in key):
        return key, "native_tamil"

    try:
        resp = httpx.get(
            TRANSLATE_URL,
            params={"client": "gtx", "sl": "en", "tl": "ta", "dt": "t", "q": key},
            timeout=3.0,
        )
        if resp.status_code == 200:
            data = resp.json()
            if isinstance(data, list) and data and isinstance(data[0], list):
                translated = "".join(part[0] for part in data[0] if part and part[0]).strip()
                if translated:
                    _TRANSLATION_CACHE[key] = translated
                    return translated, "translated"
    except Exception as exc:
        logger.debug("Translation fallback for '%s': %s", key[:40], exc)

    return key, "fallback_original"
