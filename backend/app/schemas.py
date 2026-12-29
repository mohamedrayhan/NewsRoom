from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, Field


RegionType = Literal["tamil_nadu", "india", "international"]
VerificationType = Literal["single_source", "developing", "corroborated"]


class NormalizedArticle(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    source: str
    source_url: str
    image_url: Optional[str] = None
    image_source: Optional[str] = None
    image_type: str = "placeholder"  # publisher_photo, licensed_editorial_photo, illustrative, placeholder
    image_verified: bool = False
    image_status: str = "missing"    # available, missing, failed, enriched
    image_origin_article_id: Optional[str] = None
    image_origin_publisher: Optional[str] = None
    image_origin_article_url: Optional[str] = None
    image_match_type: Optional[str] = None
    image_match_confidence: Optional[float] = None
    image_attribution: Optional[str] = None
    image_usage_status: Optional[str] = None
    original_title: Optional[str] = None
    translated_title: Optional[str] = None
    translation_status: str = "original"
    published_at: datetime
    fetched_at: datetime
    language: str = "en"
    region: RegionType = "tamil_nadu"
    district: Optional[str] = None
    category: str = "general"
    priority_score: float = 0.0
    is_breaking: bool = False
    verification_status: VerificationType = "single_source"
    provider: str = "rss"
    source_count: int = 1


class BroadcastSnapshot(BaseModel):
    breaking: List[NormalizedArticle] = Field(default_factory=list)
    featured: List[NormalizedArticle] = Field(default_factory=list)
    ticker: List[NormalizedArticle] = Field(default_factory=list)
    streams: dict = Field(default_factory=dict)
    stats: dict = Field(default_factory=dict)
    providers: List[dict] = Field(default_factory=list)
    generated_at: datetime
