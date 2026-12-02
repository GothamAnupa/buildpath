import uuid

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.profile import Profile
from app.schemas.profile import ProfileUpdate

# Fields that must exist before onboarding can be marked complete.
REQUIRED_FOR_ONBOARDING = ("display_name", "skill_level", "hours_per_day", "working_days")


async def get_or_create_profile(session: AsyncSession, user_id: uuid.UUID) -> Profile:
    profile = await session.get(Profile, user_id)
    if profile is None:
        profile = Profile(id=user_id)
        session.add(profile)
        await session.commit()
        await session.refresh(profile)
    return profile


async def update_profile(
    session: AsyncSession, user_id: uuid.UUID, patch: ProfileUpdate
) -> Profile:
    profile = await get_or_create_profile(session, user_id)
    data = patch.model_dump(exclude_unset=True)

    # Explicit nulls are not allowed for non-nullable columns.
    for key in ("timezone", "notif_enabled", "onboarding_completed"):
        if key in data and data[key] is None:
            raise HTTPException(422, f"{key} cannot be null")

    for key, value in data.items():
        setattr(profile, key, value)

    if data.get("onboarding_completed"):
        missing = [f for f in REQUIRED_FOR_ONBOARDING if getattr(profile, f) in (None, [], "")]
        if missing:
            raise HTTPException(
                422,
                f"Cannot complete onboarding; missing: {', '.join(missing)}",
            )
    await session.commit()
    await session.refresh(profile)
    return profile
