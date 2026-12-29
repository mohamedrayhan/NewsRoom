from typing import Optional, Tuple

TN_DISTRICTS = {
    "chennai": ["chennai", "சென்னை", "ambattur", "tambaram", "adyar", "velachery", "guindy", "t. nagar"],
    "tirunelveli": ["tirunelveli", "nellai", "திருநெல்வேலி", "palayamkottai"],
    "madurai": ["madurai", "மதுரை"],
    "coimbatore": ["coimbatore", "kovai", "கோவை", "கோயம்புத்தூர்"],
    "trichy": ["trichy", "tiruchirappalli", "திருச்சி"],
    "salem": ["salem", "சேலம்"],
    "erode": ["erode", "ஈரோடு"],
    "vellore": ["vellore", "வேலூர்"],
    "thoothukudi": ["thoothukudi", "tuticorin", "தூத்துக்குடி"],
    "kanyakumari": ["kanyakumari", "nagercoil", "கன்னியாகுமரி"],
    "thanjavur": ["thanjavur", "tanjore", "தஞ்சாவூர்"],
    "dindigul": ["dindigul", "திண்டுக்கல்"],
    "tiruppur": ["tiruppur", "திருப்பூர்"],
    "kancheepuram": ["kancheepuram", "kanchipuram", "காஞ்சிபுரம்"],
    "cuddalore": ["cuddalore", "கடலூர்"],
}

TN_KEYWORDS = [
    "tamil nadu", "tamilnadu", "தமிழ்நாடு", "தமிழகம்", "stalin", "dmk", "aiadmk", "eps",
    "annamalai", "tvk", "vijay", "cmrl", "chennai metro", "tangedco", "tnpsc", "tasmac",
    "fort st george", "secretariat", "madras high court", "pondy", "puducherry",
]

INDIA_KEYWORDS = [
    "india", "indian", "new delhi", "parliament", "lok sabha", "rajya sabha", "modi",
    "supreme court", "rbi", "isro", "bjp", "congress", "ndtv", "rupee", "sensex", "nifty",
    "mumbai", "bengaluru", "hyderabad", "kolkata", "kerala", "karnataka", "andhra", "telangana",
]

CATEGORY_KEYWORDS = {
    "weather": ["rain", "cyclone", "flood", "monsoon", "imd", "heatwave", "storm", "heavy rain", "மழை", "புயல்", "வெள்ளம்"],
    "politics": ["election", "minister", "assembly", "parliament", "party", "cm ", "pm ", "chief minister", "vote", "bjp", "dmk", "aiadmk", "congress", "அரசியல்", "அமைச்சர்", "தேர்தல்"],
    "business": ["market", "stock", "sensex", "nifty", "economy", "gdp", "rbi", "inflation", "bank", "crore", "startup", "investment", "tariff", "trade", "வணிகம்"],
    "technology": ["ai ", "artificial intelligence", "semiconductor", "chip", "space", "isro", "nasa", "google", "apple", "microsoft", "tech", "cyber", "5g", "quantum", "தொழில்நுட்பம்"],
    "education": ["exam", "tnpsc", "neet", "cbse", "university", "college", "school", "student", "result", "scholarship", "கல்வி", "தேர்வு"],
    "crime": ["arrest", "police", "murder", "robbery", "scam", "fraud", "cbi", "ed ", "seized", "accused", "crime", "குற்றம்", "கைது"],
    "public_safety": ["accident", "fire", "rescue", "evacuat", "alert", "warning", "collapsed", "injured", "killed", "emergency"],
    "science": ["scientist", "research", "discovery", "climate", "satellite", "mission", "genome", "health study"],
    "sports": ["cricket", "ipl", "csk", "football", "chess", "olympic", "match", "tournament", "win", "score"],
    "entertainment": ["cinema", "movie", "film", "actor", "trailer", "box office", "celebrity", "music"],
}


def classify_article(title: str, description: Optional[str], default_region: str = "tamil_nadu") -> Tuple[str, Optional[str], str]:
    text = f"{title} {description or ''}".lower()

    # 1. Detect Tamil Nadu district
    district: Optional[str] = None
    for dist_name, keywords in TN_DISTRICTS.items():
        if any(kw in text for kw in keywords):
            district = dist_name
            break

    # 2. Detect region
    region = default_region
    if district or any(kw in text for kw in TN_KEYWORDS):
        region = "tamil_nadu"
    elif any(kw in text for kw in INDIA_KEYWORDS):
        if default_region != "tamil_nadu":
            region = "india"

    # 3. Detect category
    category = "general"
    for cat, keywords in CATEGORY_KEYWORDS.items():
        if any(kw in text for kw in keywords):
            category = cat
            break

    if category == "general":
        category = region

    return region, district, category
