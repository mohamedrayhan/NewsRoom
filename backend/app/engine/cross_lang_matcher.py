"""Cross-language (Tamil <-> English) high-confidence event matcher for image enrichment."""

import re
from datetime import datetime, timezone
from typing import Dict, List, Optional, Set, Tuple

# Bilingual concept/entity lexicon mapping Tamil tokens to canonical English anchors
BILINGUAL_ANCHORS: Dict[str, List[str]] = {
    # Locations
    "chennai": ["chennai", "சென்னை"],
    "madurai": ["madurai", "மதுரை"],
    "tirunelveli": ["tirunelveli", "nellai", "திருநெல்வேலி", "நெல்லை"],
    "coimbatore": ["coimbatore", "kovai", "கோவை", "கோயம்புத்தூர்"],
    "trichy": ["trichy", "tiruchirappalli", "திருச்சி"],
    "salem": ["salem", "சேலம்"],
    "erode": ["erode", "ஈரோடு"],
    "vellore": ["vellore", "வேலூர்"],
    "thoothukudi": ["thoothukudi", "tuticorin", "தூத்துக்குடி"],
    "thanjavur": ["thanjavur", "tanjore", "தஞ்சாவூர்"],
    "kanyakumari": ["kanyakumari", "nagercoil", "கன்னியாகுமரி"],
    "mullaperiyar": ["mullaperiyar", "முல்லைப்பெரியாறு", "முல்லைப் பெரியாறு"],
    "tamil_nadu": ["tamil nadu", "tamilnadu", "தமிழ்நாடு", "தமிழகம்"],
    "india": ["india", "indian", "இந்தியா", "இந்திய"],
    "delhi": ["delhi", "new delhi", "டெல்லி"],
    "kerala": ["kerala", "கேரளா"],
    "karnataka": ["karnataka", "கர்நாடகா"],
    "us": ["trump", "united states", "us ", "u.s.", "washington", "அமெரிக்கா", "டிரம்ப்"],
    "ukraine": ["ukraine", "zelensky", "உக்ரைன்"],
    "russia": ["russia", "putin", "ரஷ்யா", "புடின்"],
    "israel": ["israel", "gaza", "இஸ்ரேல்", "காசா"],
    "iran": ["iran", "tehran", "ஈரான்"],
    "cuba": ["cuba", "கியூபா"],
    "china": ["china", "beijing", "சீனா"],
    # People / Organizations
    "stalin": ["stalin", "ஸ்டாலின்"],
    "vijay": ["vijay", "tvk", "விஜய்", "தவெக"],
    "modi": ["modi", "மோடி"],
    "dmk": ["dmk", "திமுக"],
    "aiadmk": ["aiadmk", "eps", "அதிமுக", "பழனிசாமி"],
    "bjp": ["bjp", "பாஜக"],
    "congress": ["congress", "காங்கிரஸ்"],
    "isro": ["isro", "இஸ்ரோ"],
    "rbi": ["rbi", "ரிசர்வ் வங்கி"],
    "high_court": ["high court", "supreme court", "உயர் நீதிமன்றம்", "உச்ச நீதிமன்றம்"],
    # Specific event terms
    "metro": ["metro", "cmrl", "மெட்ரோ"],
    "rain": ["rain", "monsoon", "மழை", "கனமழை"],
    "cyclone": ["cyclone", "storm", "புயல்"],
    "flood": ["flood", "dam", "water level", "வெள்ளம்", "அணை", "நீர்மட்டம்"],
    "election": ["election", "poll", "vote", "தேர்தல்", "வாக்கு"],
    "budget": ["budget", "பட்ஜெட்"],
    "exam": ["exam", "neet", "tnpsc", "தேர்வு", "நீட்"],
    "plastic": ["plastic", "பிளாஸ்டிக்"],
    "hospital": ["hospital", "delivery", "மருத்துவமனை"],
    "accident": ["accident", "crash", "விபத்து"],
    "arrest": ["arrest", "seized", "police", "கைது", "பறிமுதல்", "போலீஸ்"],
    "protest": ["protest", "strike", "போராட்டம்", "வேலைநிறுத்தம்"],
    "attack": ["attack", "strike", "missile", "தாக்குதல்", "ஏவுகணை"],
    "earthquake": ["earthquake", "நிலநடுக்கம்"],
    "gold": ["gold", "தங்கம்"],
    "petrol": ["petrol", "diesel", "fuel", "பெட்ரோல்", "டீசல்"],
    "cricket": ["cricket", "ipl", "csk", "கிரிக்கெட்", "ஐபிஎல்"],
}

NUM_RE = re.compile(r"\b\d{2,}\b")


def extract_anchors(text: str) -> Tuple[Set[str], Set[str]]:
    lowered = text.lower()
    concepts: Set[str] = set()
    for canonical, terms in BILINGUAL_ANCHORS.items():
        if any(term in lowered for term in terms):
            concepts.add(canonical)
    numbers = set(NUM_RE.findall(lowered))
    return concepts, numbers


def score_cross_lang_match(
    target_title: str,
    target_pub: datetime,
    candidate_title: str,
    candidate_pub: datetime,
    same_cluster: bool = False,
) -> Tuple[float, str]:
    """
    Returns (confidence_score, level) where level is 'HIGH', 'MEDIUM', or 'LOW'.
    Only 'HIGH' is eligible for automatic cross-language image reuse.
    """
    if same_cluster:
        return 0.96, "HIGH"

    if target_pub.tzinfo is None:
        target_pub = target_pub.replace(tzinfo=timezone.utc)
    if candidate_pub.tzinfo is None:
        candidate_pub = candidate_pub.replace(tzinfo=timezone.utc)

    hours_apart = abs((target_pub - candidate_pub).total_seconds()) / 3600.0
    if hours_apart > 24.0:
        return 0.0, "LOW"

    t_concepts, t_nums = extract_anchors(target_title)
    c_concepts, c_nums = extract_anchors(candidate_title)

    shared_concepts = t_concepts & c_concepts
    shared_nums = t_nums & c_nums

    # Broad-topic guard: 1 concept (e.g. just 'chennai' or just 'vijay') is LOW confidence
    total_anchors = len(shared_concepts) + len(shared_nums)
    if len(shared_concepts) < 2 and not (len(shared_concepts) >= 1 and len(shared_nums) >= 1):
        return 0.25 if total_anchors == 1 else 0.0, "LOW"

    recency_bonus = 0.12 if hours_apart <= 6.0 else (0.06 if hours_apart <= 12.0 else 0.0)
    num_bonus = min(0.18, len(shared_nums) * 0.12)
    score = min(0.95, 0.36 + len(shared_concepts) * 0.18 + num_bonus + recency_bonus)

    if score >= 0.72 and len(shared_concepts) >= 2:
        return round(score, 2), "HIGH"
    if score >= 0.52:
        return round(score, 2), "MEDIUM"
    return round(score, 2), "LOW"


def find_best_cross_lang_image(
    target_article,
    candidate_articles: List,
) -> Optional[dict]:
    """
    Search opposite-language articles with real images for a HIGH-confidence exact-event match.
    """
    if target_article.image_url:
        return None

    best_score = 0.0
    best_candidate = None
    best_type = "same_event"

    for cand in candidate_articles:
        if cand.id == target_article.id or not cand.image_url:
            continue
        same_cluster = bool(target_article.cluster_id and target_article.cluster_id == cand.cluster_id)
        score, level = score_cross_lang_match(
            target_article.title,
            target_article.published_at,
            cand.title,
            cand.published_at,
            same_cluster=same_cluster,
        )
        if level == "HIGH" and score > best_score:
            best_score = score
            best_candidate = cand
            best_type = "same_cluster" if same_cluster else "same_event"

    if not best_candidate:
        return None

    return {
        "image_url": best_candidate.image_url,
        "image_origin_article_id": best_candidate.id,
        "image_origin_publisher": best_candidate.source,
        "image_origin_article_url": best_candidate.source_url,
        "image_match_type": best_type,
        "image_match_confidence": best_score,
        "image_attribution": f"Photo via {best_candidate.source} (same event)",
        "image_usage_status": "permitted",
    }
