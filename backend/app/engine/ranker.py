from datetime import datetime, timezone
from typing import Optional

BREAKING_KEYWORDS = [
    "breaking", "urgent", "red alert", "cyclone", "earthquake", "tsunami",
    "terror", "explosion", "crash", "fatal", "dead", "killed", "emergency",
    "war", "missile", "strike", "curfew", "flood alert", "school holiday",
    "budget", "election result", "verdict", "supreme court", "resigns",
    "அவசரம்", "எச்சரிக்கை", "புயல்", "விபத்து", "ரெட் அலர்ட்",
]

CATEGORY_BOOST = {
    "weather": 14.0,
    "public_safety": 16.0,
    "politics": 10.0,
    "education": 10.0,
    "business": 8.0,
    "technology": 8.0,
    "crime": 7.0,
    "science": 6.0,
    "sports": 3.0,
    "entertainment": -8.0,
    "general": 2.0,
}

REGION_BOOST = {
    "tamil_nadu": 28.0,  # Supports 70% TN editorial priority
    "india": 14.0,       # Supports 20% India priority
    "international": 6.0, # Supports 10% International priority
}

PRIORITY_DISTRICTS = {"chennai", "tirunelveli", "madurai", "coimbatore", "trichy", "salem", "erode", "vellore"}


def calculate_priority_and_breaking(
    title: str,
    description: Optional[str],
    published_at: datetime,
    region: str,
    district: Optional[str],
    category: str,
    source_count: int = 1,
) -> tuple[float, bool, str]:
    now = datetime.now(timezone.utc)
    if published_at.tzinfo is None:
        published_at = published_at.replace(tzinfo=timezone.utc)
    age_hours = max(0.0, (now - published_at).total_seconds() / 3600.0)

    # Recency score: 0 to 40
    if age_hours <= 1:
        recency = 40.0
    elif age_hours <= 3:
        recency = 34.0
    elif age_hours <= 6:
        recency = 26.0
    elif age_hours <= 12:
        recency = 18.0
    elif age_hours <= 24:
        recency = 10.0
    else:
        recency = max(0.0, 8.0 - (age_hours - 24.0) * 0.1)

    region_score = REGION_BOOST.get(region, 6.0)
    if district in PRIORITY_DISTRICTS:
        region_score += 8.0
    elif district:
        region_score += 4.0

    cat_score = CATEGORY_BOOST.get(category, 2.0)

    text = f"{title} {description or ''}".lower()
    has_breaking_kw = any(kw in text for kw in BREAKING_KEYWORDS)
    keyword_score = 18.0 if has_breaking_kw else 0.0

    # Multi-source corroboration bonus
    corroboration_score = min(20.0, (source_count - 1) * 9.0)

    total = round(max(0.0, recency + region_score + cat_score + keyword_score + corroboration_score), 2)

    # Strict breaking news detection: never classify every story as breaking
    is_fresh = age_hours <= 4.0
    if is_fresh and has_breaking_kw and (source_count >= 2 or total >= 72.0):
        return total, True, ("corroborated" if source_count >= 2 else "developing")
    if source_count >= 2:
        return total, (is_fresh and total >= 78.0), "corroborated"
    return total, False, ("developing" if (is_fresh and has_breaking_kw) else "single_source")
