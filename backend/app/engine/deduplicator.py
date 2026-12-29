import hashlib
import re
from difflib import SequenceMatcher
from typing import Iterable, Optional

STOPWORDS = {
    "the", "a", "an", "in", "on", "at", "of", "for", "to", "and", "or", "is", "are",
    "was", "were", "be", "been", "with", "as", "by", "from", "that", "this", "it",
    "after", "over", "into", "amid", "says", "said", "live", "news", "latest", "update",
}

PUNCT_RE = re.compile(r"[^\w\s\u0B80-\u0BFF]+", re.UNICODE)


def normalize_title(title: str) -> str:
    lowered = title.lower()
    cleaned = PUNCT_RE.sub(" ", lowered)
    tokens = [t for t in cleaned.split() if t and t not in STOPWORDS]
    return " ".join(tokens)


def title_fingerprint(title: str) -> str:
    norm = normalize_title(title)
    key = " ".join(sorted(norm.split()[:10]))
    return hashlib.sha1(key.encode("utf-8")).hexdigest()[:24]


def titles_are_similar(title_a: str, title_b: str, threshold: float = 0.72) -> bool:
    norm_a = normalize_title(title_a)
    norm_b = normalize_title(title_b)
    if not norm_a or not norm_b:
        return False
    if norm_a == norm_b:
        return True
    # Token Jaccard quick check
    set_a = set(norm_a.split())
    set_b = set(norm_b.split())
    if not set_a or not set_b:
        return False
    jaccard = len(set_a & set_b) / len(set_a | set_b)
    if jaccard >= 0.62:
        return True
    return SequenceMatcher(None, norm_a, norm_b).ratio() >= threshold


def find_matching_cluster(title: str, existing_clusters: Iterable[tuple[int, str]]) -> Optional[int]:
    for cluster_id, cluster_title in existing_clusters:
        if titles_are_similar(title, cluster_title):
            return cluster_id
    return None
