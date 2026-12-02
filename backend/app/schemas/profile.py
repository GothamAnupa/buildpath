from datetime import time
from enum import StrEnum
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class SkillLevel(StrEnum):
    beginner = "beginner"
    intermediate = "intermediate"
    advanced = "advanced"


def _check_timezone(v: str) -> str:
    try:
        ZoneInfo(v)
    except (ZoneInfoNotFoundError, ValueError, OSError) as exc:
        raise ValueError("Unknown IANA timezone") from exc
    return v


def _check_days(v: list[int]) -> list[int]:
    if not v:
        raise ValueError("Pick at least one working day")
    if any(d < 1 or d > 7 for d in v):
        raise ValueError("Working days must be 1 (Mon) to 7 (Sun)")
    return sorted(set(v))


class ProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    display_name: str | None
    skill_level: SkillLevel | None
    timezone: str
    reminder_time: time | None
    quiet_hours_start: time | None
    quiet_hours_end: time | None
    hours_per_day: float | None
    working_days: list[int] | None
    notif_enabled: bool
    onboarding_completed: bool

    @field_validator("id", mode="before")
    @classmethod
    def _id_str(cls, v):
        return str(v)


class ProfileUpdate(BaseModel):
    """Partial update: only fields present in the request body are changed."""

    model_config = ConfigDict(extra="forbid")

    display_name: str | None = Field(default=None, min_length=1, max_length=80)
    skill_level: SkillLevel | None = None
    timezone: str | None = Field(default=None, max_length=64)
    reminder_time: time | None = None
    quiet_hours_start: time | None = None
    quiet_hours_end: time | None = None
    hours_per_day: float | None = Field(default=None, ge=0.5, le=16)
    working_days: list[int] | None = None
    notif_enabled: bool | None = None
    onboarding_completed: bool | None = None

    @field_validator("display_name")
    @classmethod
    def _strip_name(cls, v):
        if v is None:
            return v
        v = v.strip()
        if not v:
            raise ValueError("Name cannot be blank")
        return v

    @field_validator("timezone")
    @classmethod
    def _tz(cls, v):
        return v if v is None else _check_timezone(v)

    @field_validator("working_days")
    @classmethod
    def _days(cls, v):
        return v if v is None else _check_days(v)

    @model_validator(mode="after")
    def _quiet_pair(self):
        sent = self.model_fields_set
        if ("quiet_hours_start" in sent) != ("quiet_hours_end" in sent):
            raise ValueError("Set quiet_hours_start and quiet_hours_end together")
        return self
