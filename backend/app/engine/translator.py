"""Lightweight, rate-limited English -> Tamil headline translator.

Uses deep-translator's MyMemoryTranslator (no heavy transformer models and no
unauthenticated requests to translate.googleapis.com), backed by a persistent
JSON cache and strict rate limiting so each headline is translated at most once.
"""

import json
import logging
import threading
import time
from pathlib import Path
from typing import Dict, Tuple

logger = logging.getLogger(__name__)

_CACHE_FILE = Path(__file__).resolve().parents[2] / "translation_cache.json"
_LOCK = threading.Lock()
_LAST_REQUEST_TS = 0.0
_MIN_INTERVAL_SECONDS = 0.5
_COOLDOWN_UNTIL = 0.0


def _load_cache() -> Dict[str, str]:
    try:
        if _CACHE_FILE.exists():
            data = json.loads(_CACHE_FILE.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
    except Exception as exc:
        logger.debug("Could not load translation cache: %s", exc)
    return {}


def _save_cache(cache: Dict[str, str]) -> None:
    try:
        _CACHE_FILE.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")
    except Exception as exc:
        logger.debug("Could not save translation cache: %s", exc)


_TRANSLATION_CACHE: Dict[str, str] = _load_cache()

try:
    from deep_translator import MyMemoryTranslator  # type: ignore

    _translator = MyMemoryTranslator(source="en-GB", target="ta-IN")
except Exception as exc:
    logger.warning("deep-translator MyMemoryTranslator unavailable: %s", exc)
    _translator = None


def translate_en_to_ta_cached(text: str) -> Tuple[str, str]:
    """
    Returns (translated_text, status) where status is one of:
    'translated', 'native_tamil', 'fallback_original', or 'skipped'.
    Never throws and never blocks an article from appearing in the broadcast.
    """
    global _LAST_REQUEST_TS, _COOLDOWN_UNTIL

    if not text or not text.strip():
        return text, "skipped"

    key = text.strip()
    if key in _TRANSLATION_CACHE:
        return _TRANSLATION_CACHE[key], "translated"

    # Skip if already contains Tamil Unicode block
    if any("\u0B80" <= ch <= "\u0BFF" for ch in key):
        return key, "native_tamil"

    if _translator is None:
        return key, "fallback_original"

    now = time.monotonic()
    if now < _COOLDOWN_UNTIL:
        return key, "fallback_original"

    with _LOCK:
        # Double-check cache after acquiring lock
        if key in _TRANSLATION_CACHE:
            return _TRANSLATION_CACHE[key], "translated"

        elapsed = time.monotonic() - _LAST_REQUEST_TS
        if elapsed < _MIN_INTERVAL_SECONDS:
            time.sleep(_MIN_INTERVAL_SECONDS - elapsed)

        try:
            _LAST_REQUEST_TS = time.monotonic()
            translated = _translator.translate(key[:450])
            if translated and translated.strip():
                result = translated.strip()
                _TRANSLATION_CACHE[key] = result
                _save_cache(_TRANSLATION_CACHE)
                return result, "translated"
        except Exception as exc:
            logger.debug("MyMemory translation fallback for '%s': %s", key[:40], exc)
            # Back off for 30s on errors/rate limits
            _COOLDOWN_UNTIL = time.monotonic() + 30.0

    return key, "fallback_original"
