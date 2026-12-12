"""Task generation with Claude, behind a small interface so tests can use a fake."""

from __future__ import annotations

import datetime as dt
import logging
import uuid
from typing import Protocol

import anthropic
from pydantic import ValidationError

from .models import DailyTaskResponse, GeneratedTask, TaskContext
from .prompt import SYSTEM_PROMPT, user_prompt

log = logging.getLogger("daylight.generator")


class GenerationError(Exception):
    """Generation failed in a way the client can retry later."""


class TaskGenerator(Protocol):
    def generate(self, date: dt.date, context: TaskContext | None = None) -> DailyTaskResponse: ...


def to_response(task: GeneratedTask, date: dt.date, max_minutes: int = 15) -> DailyTaskResponse:
    """Applies business rules (5-15 minutes, length limits, no links). Raises ValidationError."""
    if task.estimated_minutes > max_minutes:
        # Reuses ValidationError so the caller treats it like any other broken rule.
        raise ValidationError.from_exception_data(
            "DailyTaskResponse",
            [{"type": "less_than_equal", "loc": ("estimatedMinutes",), "input": task.estimated_minutes, "ctx": {"le": max_minutes}}],
        )
    return DailyTaskResponse(
        id=str(uuid.uuid4()),
        title=task.title,
        category=task.category,
        action=task.action,
        estimated_minutes=task.estimated_minutes,
        reason=task.reason,
        created_date=date,
    )


class ClaudeTaskGenerator:
    # One retry covers an occasional output that misses a business rule.
    MAX_ATTEMPTS = 2

    def __init__(self, model: str, client: anthropic.Anthropic | None = None) -> None:
        self._model = model
        # The SDK reads ANTHROPIC_API_KEY. A short timeout keeps the extension responsive;
        # the SDK retries transient failures itself.
        self._client = client or anthropic.Anthropic(timeout=60.0, max_retries=2)

    def generate(self, date: dt.date, context: TaskContext | None = None) -> DailyTaskResponse:
        max_minutes = context.preferences.max_minutes if context else 15
        prompt = user_prompt(date, context)
        last_problem = "no attempts made"
        for attempt in range(1, self.MAX_ATTEMPTS + 1):
            try:
                message = self._client.beta.messages.parse(
                    model=self._model,
                    max_tokens=16000,
                    # A short, focused task: medium effort is plenty (and is this model's default).
                    output_config={"effort": "medium"},
                    system=SYSTEM_PROMPT,
                    messages=[{"role": "user", "content": prompt}],
                    output_format=GeneratedTask,
                    # Retry on another model server-side if this one declines for policy reasons.
                    betas=["server-side-fallback-2026-07-01"],
                    fallbacks="default",
                )
            except anthropic.AuthenticationError as exc:
                log.error("Anthropic rejected the API key (request_id=%s)", getattr(exc, "request_id", None))
                raise GenerationError("The server's Anthropic API key is invalid.") from exc
            except anthropic.RateLimitError as exc:
                raise GenerationError("The AI provider is rate limiting requests. Try again later.") from exc
            except anthropic.BadRequestError as exc:
                log.error("Bad request to Anthropic: %s", exc.message)
                raise GenerationError("The AI request was rejected.") from exc
            except anthropic.APIStatusError as exc:
                log.warning("Anthropic API error %s: %s", exc.status_code, exc.message)
                raise GenerationError("The AI provider had an error. Try again later.") from exc
            except anthropic.APIConnectionError as exc:
                raise GenerationError("Could not reach the AI provider. Try again later.") from exc

            if message.stop_reason == "refusal":
                log.warning("Generation declined (category=%s)", getattr(message.stop_details, "category", None))
                last_problem = "the model declined"
                continue
            if message.stop_reason == "max_tokens":
                last_problem = "the response was cut off"
                continue
            parsed = message.parsed_output
            if parsed is None:
                last_problem = "the response could not be parsed"
                continue
            try:
                return to_response(parsed, date, max_minutes)
            except ValidationError as exc:
                last_problem = f"the task broke a rule ({exc.error_count()} issue(s))"
                log.info("Attempt %d rejected: %s", attempt, exc.errors(include_url=False))
        raise GenerationError(f"Could not generate a valid task: {last_problem}.")
