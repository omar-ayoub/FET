import os
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from slowapi.errors import RateLimitExceeded
from fastapi.middleware.cors import CORSMiddleware

import structlog
from app.config import settings
from app.database import create_db_engine, get_session_maker, close_db_engine
from app.dependencies.rate_limit import limiter
from app.logging_config import setup_logging
from app.routers import (
    ai,
    audio,
    auth,
    health,
    expenses,
    corrections,
    glossary,
    config_public,
    webauthn,
)
from app.routers.admin import router as admin_router
from app.routers import integration
from app.schemas.audio import NormalizationErrorResponse
from app.services.health import HealthService

logger = structlog.get_logger(__name__)


async def _custom_rate_limit_exceeded_handler(request: Request, exc: RateLimitExceeded):
    """Custom rate limit exception handler that returns structured JSON response."""
    from fastapi import status

    return JSONResponse(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        content=NormalizationErrorResponse(
            error_code="RATE_LIMIT_EXCEEDED",
            detail="Too many requests. Please try again later.",
        ).model_dump(),
    )


@asynccontextmanager
async def lifespan(app: FastAPI):
    setup_logging(settings.log_level, settings.environment)

    engine = create_db_engine()
    session_maker = get_session_maker()

    app.state.db_engine = engine
    app.state.session_maker = session_maker

    async with session_maker() as session:
        health_svc = HealthService(session)
        db_status = await health_svc.check_db()

    logger.info(
        "service_started",
        version=settings.app_version,
        host="0.0.0.0",
        port=8000,
        database_status=db_status,
    )

    yield

    await close_db_engine()
    logger.info("service_stopped")


async def security_headers_middleware(request: Request, call_next):
    """Add baseline security headers to every response."""
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault(
        "Permissions-Policy",
        "geolocation=(self), microphone=(self), camera=(self), payment=(), usb=()",
    )
    if settings.is_production:
        response.headers.setdefault(
            "Strict-Transport-Security",
            "max-age=63072000; includeSubDomains; preload",
        )
    # Allow Google Maps embed iframe and self-served assets; block by default elsewhere.
    response.headers.setdefault(
        "Content-Security-Policy",
        (
            "default-src 'self'; "
            "script-src 'self' 'unsafe-inline'; "
            "style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data: blob: https://*.googleapis.com https://*.gstatic.com; "
            "font-src 'self' data:; "
            "media-src 'self' blob:; "
            "connect-src 'self'; "
            "frame-src https://www.google.com https://maps.google.com; "
            "frame-ancestors 'none'; "
            "base-uri 'self'; "
            "form-action 'self'"
        ),
    )
    return response


async def log_requests(request: Request, call_next):
    request_id = str(uuid.uuid4())
    structlog.contextvars.bind_contextvars(request_id=request_id)

    start_time = time.perf_counter()

    logger.info(
        "request_started",
        path=request.url.path,
        method=request.method,
    )

    try:
        response = await call_next(request)
        duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
        logger.info(
            "request_completed",
            path=request.url.path,
            method=request.method,
            status_code=response.status_code,
            duration_ms=duration_ms,
        )
        return response
    except Exception as e:
        duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
        logger.error(
            "request_failed",
            path=request.url.path,
            method=request.method,
            duration_ms=duration_ms,
            error_type=type(e).__name__,
            error_message=str(e),
            exc_info=e,
        )
        raise
    finally:
        structlog.contextvars.unbind_contextvars("request_id")


def create_app() -> FastAPI:
    is_production = settings.environment == "production"
    app = FastAPI(
        title="Pillars Voice Ops API",
        version=settings.app_version,
        description="Backend API for Pillars Voice Ops expense tracking system",
        lifespan=lifespan,
        docs_url=None if is_production else "/docs",
        redoc_url=None if is_production else "/redoc",
        openapi_url=None if is_production else "/openapi.json",
    )

    app.middleware("http")(log_requests)
    app.middleware("http")(security_headers_middleware)

    origins = [o.strip() for o in settings.allowed_origins.split(",") if o.strip()]
    if origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=origins,
            allow_credentials=True,
            allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            allow_headers=["Authorization", "Content-Type", "X-Requested-With"],
            max_age=600,
        )
    else:
        # No cross-origin access — same-origin only (PWA + API on same host)
        app.add_middleware(
            CORSMiddleware,
            allow_origins=[],
            allow_credentials=False,
            allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            allow_headers=["Authorization", "Content-Type"],
        )

    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, _custom_rate_limit_exceeded_handler)

    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(webauthn.router)
    app.include_router(audio.router)
    app.include_router(ai.router)
    app.include_router(expenses.router)
    app.include_router(corrections.router)
    app.include_router(glossary.router)
    app.include_router(config_public.router)
    app.include_router(admin_router)
    app.include_router(integration.router)

    # Serve the PWA frontend from /app/static if it exists (production)
    static_dir = "/app/static"
    if os.path.isdir(static_dir):
        app.mount(
            "/assets", StaticFiles(directory=f"{static_dir}/assets"), name="assets"
        )

        @app.get("/{full_path:path}", include_in_schema=False)
        async def serve_spa(full_path: str):
            # API and known paths are already handled above; fall through to index.html
            index = f"{static_dir}/index.html"
            return FileResponse(index)

    return app


app = create_app()
