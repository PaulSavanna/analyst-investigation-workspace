from __future__ import annotations

import json
from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Investigation Workspace"
    app_env: str = "development"
    api_prefix: str = "/api/v1"
    database_url: str = "sqlite:///./workspace.db"
    app_demo_username: str = "analyst"
    app_demo_password: str = "change-me"
    auth_secret: str = "investigation-workspace-dev-secret"
    auth_token_ttl_seconds: int = 28800
    seed_demo_data: bool = True
    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:5174"])

    model_config = SettingsConfigDict(
        env_file=(".env", ".env.example"),
        extra="ignore",
        case_sensitive=False,
    )

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: object) -> list[str]:
        if value is None:
            return []

        if isinstance(value, list):
            return [str(item).rstrip("/") for item in value]

        if isinstance(value, str):
            text = value.strip()
            if not text:
                return []

            if text.startswith("["):
                parsed = json.loads(text)
                if not isinstance(parsed, list):
                    raise ValueError("CORS_ORIGINS JSON value must be a list.")
                return [str(item).rstrip("/") for item in parsed]

            return [item.strip().rstrip("/") for item in text.split(",") if item.strip()]

        raise TypeError("Unsupported CORS_ORIGINS format.")


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
