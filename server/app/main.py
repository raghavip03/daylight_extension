"""Daylight task API.

POST /v1/tasks/daily   Generate one task for the given local date (auth required).
POST /v1/coding/review Review a Daily Coding answer and ask a follow-up (auth required).
GET  /v1/auth/check    Verify the access token (auth required).
GET  /healthz          Liveness probe (no auth, no details).
"""

from __future__ import annotations

import hmac
import logging

from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .coding import ClaudeCodeReviewer, CodeReviewer, ReviewRequest, ReviewResponse
from .config import Settings, load_settings
from .generator import ClaudeTaskGenerator, GenerationError, TaskGenerator
from .limits import SlidingWindowLimiter
from .models import DailyTaskRequest, DailyTaskResponse

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")


def create_app(
    settings: Settings | None = None,
    generator: TaskGenerator | None = None,
    reviewer: CodeReviewer | None = None,
) -> FastAPI:
    settings = settings or load_settings()
    generator = generator or ClaudeTaskGenerator(model=settings.model)
    reviewer = reviewer or ClaudeCodeReviewer(model=settings.model)

    app = FastAPI(
        title="Daylight API",
        docs_url="/docs" if settings.enable_docs else None,
        redoc_url=None,
        openapi_url="/openapi.json" if settings.enable_docs else None,
    )
    if settings.allowed_origins:
        # The extension itself calls with host permissions and doesn't need CORS;
        # this is for `npm run dev` (e.g. http://localhost:5173).
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.allowed_origins,
            allow_methods=["GET", "POST"],
            allow_headers=["Authorization", "Content-Type"],
        )

    hourly = SlidingWindowLimiter(settings.generations_per_hour, 3600)
    daily = SlidingWindowLimiter(settings.generations_per_day, 86400)
    reviews_hourly = SlidingWindowLimiter(settings.reviews_per_hour, 3600)
    reviews_daily = SlidingWindowLimiter(settings.reviews_per_day, 86400)
    auth_failures = SlidingWindowLimiter(settings.auth_failures_per_minute, 60)
    bearer = HTTPBearer(auto_error=False)

    def require_token(request: Request, credentials: HTTPAuthorizationCredentials | None = Depends(bearer)) -> None:
        client_ip = request.client.host if request.client else "unknown"
        supplied = credentials.credentials if credentials else ""
        # Constant-time comparison so the token can't be guessed byte by byte.
        if hmac.compare_digest(supplied.encode(), settings.api_token.encode()):
            return
        if not auth_failures.allow(client_ip):
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many failed attempts.")
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, "Invalid or missing token.", headers={"WWW-Authenticate": "Bearer"}
        )

    @app.get("/healthz")
    def healthz() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/v1/auth/check", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(require_token)])
    def auth_check() -> None:
        return None

    def over_limit(limiters: tuple[tuple[SlidingWindowLimiter, str], ...], what: str) -> JSONResponse | None:
        # Hourly and daily limits guard spend; the daily one is a hard cap on paid calls.
        for limiter, scope in limiters:
            if not limiter.allow(what):
                return JSONResponse(
                    {"detail": f"{what.capitalize()} limit for this {scope} reached."},
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    headers={"Retry-After": str(limiter.retry_after(what))},
                )
        return None

    @app.post("/v1/tasks/daily", response_model=DailyTaskResponse, dependencies=[Depends(require_token)])
    def daily_task(body: DailyTaskRequest) -> DailyTaskResponse | JSONResponse:
        limited = over_limit(((hourly, "hour"), (daily, "day")), "generation")
        if limited:
            return limited
        try:
            return generator.generate(body.date, body.context)
        except GenerationError as exc:
            return JSONResponse({"detail": str(exc)}, status_code=status.HTTP_502_BAD_GATEWAY)

    @app.post("/v1/coding/review", response_model=ReviewResponse, dependencies=[Depends(require_token)])
    def coding_review(body: ReviewRequest) -> ReviewResponse | JSONResponse:
        limited = over_limit(((reviews_hourly, "hour"), (reviews_daily, "day")), "review")
        if limited:
            return limited
        try:
            return reviewer.review(body)
        except GenerationError as exc:
            return JSONResponse({"detail": str(exc)}, status_code=status.HTTP_502_BAD_GATEWAY)

    return app


def get_app() -> FastAPI:
    """Factory for uvicorn: `uvicorn app.main:get_app --factory`."""
    return create_app()
