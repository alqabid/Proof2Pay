from contextlib import asynccontextmanager
import logging
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.middleware.base import BaseHTTPMiddleware

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.database import Base, engine, ensure_schema_columns
from app.middleware.rate_limit import RateLimitMiddleware
import app.models  # noqa: F401  Ensure all SQLAlchemy models are registered


logger = logging.getLogger("proof2pay.security")
DEFAULT_SECRET_KEY = "dev-secret-key-replace-in-production"


def _log_security_posture() -> None:
    """Surface unsafe configuration in the deploy logs (non-fatal so a misconfig never causes an outage)."""
    settings = get_settings()
    if settings.app_env != "production":
        logger.warning(
            "APP_ENV is '%s', not 'production'. Production-only protections are DISABLED "
            "(hidden reset tokens, verified Google tokens, HSTS, WhatsApp code lock-down).",
            settings.app_env,
        )
    if settings.secret_key == DEFAULT_SECRET_KEY:
        logger.critical(
            "SECRET_KEY is the public default from the source code. Anyone can forge login tokens. "
            "Set a long random SECRET_KEY in the environment immediately."
        )


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Attach standard HTTP security headers to every API response."""

    def __init__(self, app, is_production: bool = False):
        super().__init__(app)
        self.is_production = is_production

    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "camera=(), geolocation=()")
        if self.is_production:
            response.headers.setdefault(
                "Strict-Transport-Security", "max-age=31536000; includeSubDomains"
            )
        return response


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    ensure_schema_columns()
    _log_security_posture()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        description=(
            "Backend API for Proof2Pay Africa: turning business needs into structured "
            "opportunities and verifiable Proof of Work."
        ),
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["*"],
    )
    app.add_middleware(GZipMiddleware, minimum_size=500)
    app.add_middleware(RateLimitMiddleware, max_requests=300, window_seconds=60)
    app.add_middleware(SecurityHeadersMiddleware, is_production=settings.app_env == "production")

    app.include_router(api_router, prefix=settings.api_v1_prefix)

    uploads_dir = Path(__file__).resolve().parents[1] / "uploads"
    uploads_dir.mkdir(parents=True, exist_ok=True)
    app.mount("/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")

    @app.get("/health", tags=["Health"])
    def health_check():
        return {"status": "ok", "service": settings.app_name}

    return app


app = create_app()
