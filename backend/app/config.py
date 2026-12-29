from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    log_level: str = "INFO"

    database_url: str = "sqlite:///./newsroom.db"

    gnews_api_key: str = ""
    newsapi_api_key: str = ""
    guardian_api_key: str = ""
    redis_url: str = ""
    ai_classification_api_key: str = ""

    cors_origins: str = "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173"

    rss_poll_interval_seconds: int = 180
    gnews_poll_interval_seconds: int = 600
    newsapi_poll_interval_seconds: int = 900
    guardian_poll_interval_seconds: int = 600

    request_timeout_seconds: float = 15.0

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache()
def get_settings() -> Settings:
    return Settings()
