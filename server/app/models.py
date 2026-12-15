"""Request/response models. Field limits keep requests small and responses sane."""

from __future__ import annotations

import datetime as dt
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel

Category = Literal["career", "college", "research", "learning"]

# Caps on the personal context. They keep a request (and so the paid prompt) small
# even if the extension has a bug or someone else holds the token. The extension
# trims to these limits before sending; the server rejects anything over them.
MAX_COMPANIES = 50
MAX_COLLEGES = 20
MAX_RECENT_TASKS = 14
MAX_NOTES = 7
MAX_NOTE_LENGTH = 2000


class _Strict(BaseModel):
    """Unknown fields are rejected; JSON uses camelCase like the extension."""

    model_config = ConfigDict(extra="forbid", alias_generator=to_camel, populate_by_name=True)


class CompanyContext(_Strict):
    name: str = Field(min_length=1, max_length=100)
    status: Literal["interested", "applied", "interviewing", "closed"] | None = None


class CollegeContext(_Strict):
    name: str = Field(min_length=1, max_length=120)
    program: str = Field(default="", max_length=120)
    deadline: dt.date | None = None
    status: Literal["not-started", "in-progress", "submitted", "decision-received"]


class PastTask(_Strict):
    title: str = Field(min_length=1, max_length=200)
    category: Category
    status: Literal["completed", "skipped"]
    # The local date the task was given.
    date: dt.date


class NoteContext(_Strict):
    # The local date the note was written for.
    date: dt.date
    text: str = Field(min_length=1, max_length=MAX_NOTE_LENGTH)


CategoryWeight = Literal["more", "normal", "less"]


class CategoryPreferences(_Strict):
    career: CategoryWeight = "normal"
    college: CategoryWeight = "normal"
    research: CategoryWeight = "normal"
    learning: CategoryWeight = "normal"


class Preferences(_Strict):
    categories: CategoryPreferences = Field(default_factory=CategoryPreferences)
    max_minutes: Literal[5, 10, 15] = 15


class TaskContext(_Strict):
    companies: list[CompanyContext] = Field(default_factory=list, max_length=MAX_COMPANIES)
    colleges: list[CollegeContext] = Field(default_factory=list, max_length=MAX_COLLEGES)
    recent_tasks: list[PastTask] = Field(default_factory=list, max_length=MAX_RECENT_TASKS)
    # The person's own daily notes, newest first. Empty when they turned notes off.
    notes: list[NoteContext] = Field(default_factory=list, max_length=MAX_NOTES)
    preferences: Preferences = Field(default_factory=Preferences)


class DailyTaskRequest(_Strict):
    # The extension's *local* calendar date; the task is "for" this day.
    date: dt.date
    # Optional so a Phase 4 extension (date only) keeps working.
    context: TaskContext | None = None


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
        # The context never includes URLs, so any link would be invented.
        lowered = value.lower()
        if "http://" in lowered or "https://" in lowered or "www." in lowered:
            raise ValueError("must not contain links")
        return value.strip()
