"""LearnEase AI FastAPI Application Entrypoint."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from starlette.middleware.base import BaseHTTPMiddleware

from app.api.v1 import agent, auth, documents, games, labs, learning, profile, teachers_admin, tutor
from app.core.config import get_settings
from app.core.logging_config import configure_logging
from app.core.rate_limit import limiter
from app.db.session import Base, engine
from app.services.ai_provider import ai_manager


configure_logging()
logger = logging.getLogger("learnease.main")


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        return response


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Ensure schema exists if running directly without manual alembic step in tests/dev
    Base.metadata.create_all(bind=engine)
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        description="LearnEase AI — Adaptive, Multilingual, Accessible & Gamified Learning Ecosystem API",
        lifespan=lifespan,
    )
    app.state.limiter = limiter

    app.add_middleware(SecurityHeadersMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(RateLimitExceeded)
    async def _rate_limit_handler(_request: Request, _exc: RateLimitExceeded):
        return JSONResponse(status_code=429, content={"detail": "Rate limit exceeded. Please pause briefly."})

    @app.exception_handler(Exception)
    async def _safe_exception_handler(_request: Request, exc: Exception):
        logger.exception("Unhandled error: %s", type(exc).__name__)
        return JSONResponse(status_code=500, content={"detail": "An internal error occurred. Please try again."})

    @app.get("/health")
    def health_check() -> dict:
        return {
            "status": "ok",
            "app": settings.app_name,
            "ai_status": ai_manager.status(),
        }

    api_prefix = "/api/v1"
    app.include_router(auth.router, prefix=api_prefix)
    app.include_router(profile.router, prefix=api_prefix)
    app.include_router(documents.router, prefix=api_prefix)
    app.include_router(tutor.router, prefix=api_prefix)
    app.include_router(agent.router, prefix=api_prefix)
    app.include_router(learning.router, prefix=api_prefix)
    app.include_router(games.router, prefix=api_prefix)
    app.include_router(teachers_admin.router, prefix=api_prefix)
    app.include_router(labs.router, prefix=api_prefix)

    return app


app = create_app()
