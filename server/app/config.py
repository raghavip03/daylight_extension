"""Configuration from environment variables. Secrets never have defaults."""

from __future__ import annotations

import os
from dataclasses import dataclass, field

MIN_TOKEN_LENGTH = 32


class ConfigError(RuntimeError):
    pass


def _int_env(name: str, default: int) -> int:
    raw = os.environ.get(name)
    if raw is None or raw == "":
        return default
    try:
        return int(raw)
    except ValueError as exc:
        raise ConfigError(f"{name} must be an integer, got {raw!r}") from exc


@dataclass(frozen=True)
class Settings:
    api_token: str
    allowed_origins: list[str] = field(default_factory=list)
    model: str = "claude-opus-5-5"
    generations_per_hour: int = 5
    generations_per_day: int = 10
    # Code reviews are short and interactive, so they get their own, larger budget.
    reviews_per_hour: int = 20
    reviews_per_day: int = 40
    auth_failures_per_minute: int = 10
    enable_docs: bool = False


def load_settings() -> Settings:
    """Reads settings and fails closed: the server refuses to start without a strong access token."""
    token = os.environ.get("DAYLIGHT_API_TOKEN", "")
    if len(token) < MIN_TOKEN_LENGTH:
        raise ConfigError(
            f"DAYLIGHT_API_TOKEN must be set to a random string of at least {MIN_TOKEN_LENGTH} characters "
            '(generate one with: python -c "import secrets; print(secrets.token_urlsafe(32))")'
        )
    # ANTHROPIC_API_KEY is read by the Anthropic SDK itself; fail early if it's missing.
    if not os.environ.get("ANTHROPIC_API_KEY"):
        raise ConfigError("ANTHROPIC_API_KEY must be set")

    origins = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "").split(",") if o.strip()]
    return Settings(
        api_token=token,
        allowed_origins=origins,
        model=os.environ.get("DAYLIGHT_MODEL", "claude-opus-5-5"),
        generations_per_hour=_int_env("GENERATIONS_PER_HOUR", 5),
        generations_per_day=_int_env("GENERATIONS_PER_DAY", 10),
        reviews_per_hour=_int_env("REVIEWS_PER_HOUR", 20),
        reviews_per_day=_int_env("REVIEWS_PER_DAY", 40),
        auth_failures_per_minute=_int_env("AUTH_FAILURES_PER_MINUTE", 10),
        enable_docs=os.environ.get("ENABLE_DOCS", "") == "1",
    )
