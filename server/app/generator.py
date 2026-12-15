"""Task generation with Claude, behind a small interface so tests can use a fake."""

from __future__ import annotations

import datetime as dt
import logging
import uuid
from typing import Any, Protocol

from pydantic import ValidationError

from . import claude
from .claude import GenerationError
from .models import DailyTaskResponse, GeneratedTask, TaskContext
from .prompt import SYSTEM_PROMPT, user_prompt

log = logging.getLogger("daylight.generator")

__all__ = ["ClaudeTaskGenerator", "GenerationError", "TaskGenerator", "to_response"]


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

    def __init__(self, model: str, client: Any | None = None) -> None:
        self._model = model
        self._client = client or claude.make_client()

    def generate(self, date: dt.date, context: TaskContext | None = None) -> DailyTaskResponse:
        max_minutes = context.preferences.max_minutes if context else 15
        prompt = user_prompt(date, context)
        last_problem = "no attempts made"
        for attempt in range(1, self.MAX_ATTEMPTS + 1):
            try:
                parsed = claude.parse(
                    self._client,
                    model=self._model,
                    system=SYSTEM_PROMPT,
                    user=prompt,
                    output_format=GeneratedTask,
                    # A short, focused task: medium effort is plenty (and is this model's default).
                    effort="medium",
                    max_tokens=16000,
                )
                return to_response(parsed, date, max_minutes)
            except claude.Rejected as exc:
                last_problem = str(exc)
            except ValidationError as exc:
                last_problem = f"the task broke a rule ({exc.error_count()} issue(s))"
                # Only which rule failed: the rejected text can echo personal data.
                log.info("Attempt %d rejected: %s", attempt, [(err["loc"], err["type"]) for err in exc.errors()])
        raise GenerationError(f"Could not generate a valid task: {last_problem}.")
