import uuid
from datetime import datetime, time

from sqlalchemy import JSON, Boolean, DateTime, Integer, Numeric, String, Time, Uuid, func
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base

# int[] on Postgres, JSON on SQLite (unit tests)
IntArray = ARRAY(Integer).with_variant(JSON(), "sqlite")


class Profile(Base):
    """One row per auth user. `id` equals auth.users.id (FK added in the migration)."""

    __tablename__ = "profiles"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    display_name: Mapped[str | None] = mapped_column(String(80))
    skill_level: Mapped[str | None] = mapped_column(String(20))
    timezone: Mapped[str] = mapped_column(String(64), default="UTC", server_default="UTC")
    reminder_time: Mapped[time | None] = mapped_column(Time)
    quiet_hours_start: Mapped[time | None] = mapped_column(Time)
    quiet_hours_end: Mapped[time | None] = mapped_column(Time)
    hours_per_day: Mapped[float | None] = mapped_column(Numeric(4, 2, asdecimal=False))
    working_days: Mapped[list[int] | None] = mapped_column(IntArray)  # ISO: 1=Mon .. 7=Sun
    notif_enabled: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    onboarding_completed: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="false"
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
