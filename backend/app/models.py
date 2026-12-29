from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Publisher(Base):
    __tablename__ = "publishers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), unique=True, nullable=False, index=True)
    domain = Column(String(255), nullable=True)
    reliability_weight = Column(Float, default=1.0, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    articles = relationship("Article", back_populates="publisher_rel")


class NewsCategory(Base):
    __tablename__ = "news_categories"

    id = Column(Integer, primary_key=True, index=True)
    slug = Column(String(64), unique=True, nullable=False, index=True)
    label = Column(String(120), nullable=False)
    priority_weight = Column(Float, default=1.0, nullable=False)


class StoryCluster(Base):
    __tablename__ = "story_clusters"

    id = Column(Integer, primary_key=True, index=True)
    canonical_title = Column(Text, nullable=False)
    fingerprint = Column(String(128), unique=True, nullable=False, index=True)
    region = Column(String(32), nullable=False, default="tamil_nadu", index=True)
    category = Column(String(64), nullable=False, default="general", index=True)
    source_count = Column(Integer, default=1, nullable=False)
    max_priority = Column(Float, default=0.0, nullable=False, index=True)
    first_seen_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    last_updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    articles = relationship("Article", back_populates="cluster")


class Article(Base):
    __tablename__ = "articles"

    id = Column(String(64), primary_key=True, index=True)
    title = Column(Text, nullable=False)
    description = Column(Text, nullable=True)
    source = Column(String(200), nullable=False, index=True)
    source_url = Column(Text, nullable=False)
    canonical_url = Column(String(1024), unique=True, nullable=False, index=True)
    image_url = Column(Text, nullable=True)
    image_source = Column(String(120), nullable=True)
    image_type = Column(String(32), default="placeholder", nullable=False)
    image_verified = Column(Boolean, default=False, nullable=False)
    image_status = Column(String(32), default="missing", nullable=False)
    published_at = Column(DateTime(timezone=True), nullable=False, index=True)
    fetched_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
    last_updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
    language = Column(String(16), default="en", nullable=False, index=True)
    region = Column(String(32), default="tamil_nadu", nullable=False, index=True)
    district = Column(String(64), nullable=True, index=True)
    category = Column(String(64), default="general", nullable=False, index=True)
    priority_score = Column(Float, default=0.0, nullable=False, index=True)
    is_breaking = Column(Boolean, default=False, nullable=False, index=True)
    verification_status = Column(String(32), default="single_source", nullable=False)
    provider = Column(String(64), nullable=False, index=True)

    publisher_id = Column(Integer, ForeignKey("publishers.id"), nullable=True)
    cluster_id = Column(Integer, ForeignKey("story_clusters.id"), nullable=True, index=True)

    publisher_rel = relationship("Publisher", back_populates="articles")
    cluster = relationship("StoryCluster", back_populates="articles")

    __table_args__ = (
        Index("ix_articles_region_priority_pub", "region", "priority_score", "published_at"),
        Index("ix_articles_breaking_pub", "is_breaking", "published_at"),
    )


class BreakingNewsEvent(Base):
    __tablename__ = "breaking_news_events"

    id = Column(Integer, primary_key=True, index=True)
    article_id = Column(String(64), ForeignKey("articles.id"), nullable=False, index=True)
    cluster_id = Column(Integer, ForeignKey("story_clusters.id"), nullable=True)
    headline = Column(Text, nullable=False)
    status = Column(String(32), default="active", nullable=False, index=True)  # active, expired
    severity = Column(String(32), default="breaking", nullable=False)  # breaking, developing
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=True)


class IngestionLog(Base):
    __tablename__ = "ingestion_logs"

    id = Column(Integer, primary_key=True, index=True)
    provider = Column(String(64), nullable=False, index=True)
    status = Column(String(32), nullable=False)  # ok, partial, error
    articles_fetched = Column(Integer, default=0, nullable=False)
    articles_inserted = Column(Integer, default=0, nullable=False)
    duration_ms = Column(Integer, default=0, nullable=False)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)


class ProviderHealth(Base):
    __tablename__ = "provider_health"

    provider = Column(String(64), primary_key=True)
    status = Column(String(32), default="unknown", nullable=False)  # healthy, degraded, down, unconfigured
    consecutive_failures = Column(Integer, default=0, nullable=False)
    last_success_at = Column(DateTime(timezone=True), nullable=True)
    last_attempt_at = Column(DateTime(timezone=True), nullable=True)
    last_error = Column(Text, nullable=True)
    freshness_note = Column(String(255), nullable=True)
