from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or defaults."""

    APP_NAME: str = "Cloud Disaster Recovery Prototype"
    APP_VERSION: str = "1.0.0"

    # Floci S3 Local Emulator configuration (dummy credentials only)
    S3_ENDPOINT_URL: str = "http://127.0.0.1:4566"
    AWS_REGION: str = "us-east-1"
    AWS_ACCESS_KEY_ID: str = "test"
    AWS_SECRET_ACCESS_KEY: str = "test"

    PRIMARY_BUCKET: str = "dr-primary-storage"
    BACKUP_BUCKET: str = "dr-backup-storage"

    # Configured Recovery Objectives (targets used to compare against actual measurements)
    CONFIGURED_RTO_SECONDS: float = 5.0
    CONFIGURED_RPO_MINUTES: int = 15

    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
