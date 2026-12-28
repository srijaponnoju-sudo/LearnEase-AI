"""Application configuration loaded from environment variables with safe local defaults."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BASE_DIR.parent


class Settings(BaseSettings):
    app_name: str = "LearnEase AI"
    app_env: str = "development"
    secret_key: str = Field(
        default="dev-only-learnease-secret-change-in-production-32chars",
        min_length=16,
    )
    access_token_expire_minutes: int = 60
    refresh_token_expire_days: int = 7

    database_url: str = f"sqlite:///{(BASE_DIR / 'learnease.db').as_posix()}"
    storage_dir: Path = BASE_DIR / "storage"
    max_upload_size_mb: int = 25

    ai_provider: str = "auto"
    ai_fallback_provider: str = ""
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    openai_compatible_api_key: str = ""
    openai_compatible_base_url: str = "https://api.openai.com/v1"
    openai_compatible_model: str = "gpt-4o-mini"
    local_llm_base_url: str = ""
    local_llm_model: str = "llama3.2"
    ai_timeout_seconds: float = 20.0
    ai_max_tokens: int = 1200
    ai_max_retries: int = 3

    tesseract_cmd: str = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Optional SMTP settings for Forgot Password 6-digit reset emails
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = "noreply@learnease.local"
    smtp_use_tls: bool = True

    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins(self) -> List[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_size_mb * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    settings.storage_dir.mkdir(parents=True, exist_ok=True)
    (settings.storage_dir / "uploads").mkdir(parents=True, exist_ok=True)
    (settings.storage_dir / "indexes").mkdir(parents=True, exist_ok=True)
    return settings
