"""Request/response models. Field limits keep requests small and responses sane."""

from __future__ import annotations

import datetime as dt
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

Category = Literal["career", "college", "research", "learning"]


class DailyTaskRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # The extension's *local* calendar date; the task is "for" this day.
    date: dt.date


class GeneratedTask(BaseModel):
    """The shape Claude is asked to produce (structured output)."""

    title: str
    category: Category
    action: str
    estimated_minutes: int
    reason: str


class DailyTaskResponse(BaseModel):
    """What the API returns. Stricter than GeneratedTask: business rules live here."""

    model_config = ConfigDict(populate_by_name=True, serialize_by_alias=True)

    id: str
    title: str = Field(min_length=3, max_length=120)
    category: Category
    action: str = Field(min_length=10, max_length=400)
    estimated_minutes: int = Field(ge=5, le=15, alias="estimatedMinutes")
    reason: str = Field(min_length=5, max_length=300)
    created_date: dt.date = Field(alias="createdDate")

    @field_validator("title", "action", "reason")
    @classmethod
    def no_links(cls, value: str) -> str:
        # Phase 4 provides no URLs as context, so any link would be invented.
        lowered = value.lower()
        if "http://" in lowered or "https://" in lowered or "www." in lowered:
            raise ValueError("must not contain links")
        return value.strip()
