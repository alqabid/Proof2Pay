import json
from functools import lru_cache
from typing import Annotated

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration loaded from environment variables."""

    app_name: str = "Proof2Pay Africa API"
    app_env: str = "development"
    debug: bool = True
    api_v1_prefix: str = "/api/v1"

    database_url: str = "sqlite:///./proof2pay_dev.db"
    secret_key: str = "dev-secret-key-replace-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 7

    cors_origins: Annotated[list[str], NoDecode] = [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "http://localhost:3000",
    ]

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, v: object) -> list[str]:
        if isinstance(v, list):
            return [str(x).strip() for x in v if str(x).strip()]
        if isinstance(v, str):
            raw = v.strip()
            if not raw:
                return ["https://proof2pay.vercel.app"]
            if raw.startswith("["):
                try:
                    parsed = json.loads(raw)
                    if isinstance(parsed, list):
                        return [str(x).strip() for x in parsed if str(x).strip()]
                except json.JSONDecodeError:
                    pass
            return [item.strip().strip("'\"") for item in raw.split(",") if item.strip()]
        return ["https://proof2pay.vercel.app"]

    platform_fee_rate: float = 0.05
    redis_url: str = "redis://localhost:6379/0"
    ai_service_url: str = "http://localhost:8001/v1"
    ai_service_timeout_seconds: int = 20
    ai_use_mock_fallback: bool = True
    gemini_api_key: str = ""
    gemini_model: str = "gemini-flash-latest"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"

    paystack_secret_key: str = ""
    paystack_webhook_secret: str = ""
    paystack_default_currency: str = "GHS"
    flutterwave_secret_key: str = ""
    frontend_url: str = "https://proof2pay.vercel.app"

    google_client_id: str = ""
    resend_api_key: str = ""
    resend_from_email: str = "Proof2Pay Africa <no-reply@proof2pay.africa>"

    supabase_url: str = ""
    supabase_service_role_key: str = ""
    supabase_storage_bucket: str = "proof2pay-files"

    smile_id_partner_id: str = ""
    smile_id_api_key: str = ""
    dojah_app_id: str = ""
    dojah_api_key: str = ""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
