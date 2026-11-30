from collections.abc import AsyncIterator
from functools import lru_cache

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import get_settings


@lru_cache
def get_engine() -> AsyncEngine:
    url = get_settings().database_url
    if not url:
        raise RuntimeError("DATABASE_URL is not configured")
    # statement_cache_size=0: required for Supabase's transaction pooler (pgbouncer, port 6543)
    return create_async_engine(
        url, pool_pre_ping=True, connect_args={"statement_cache_size": 0}
    )


@lru_cache
def get_sessionmaker() -> async_sessionmaker[AsyncSession]:
    return async_sessionmaker(get_engine(), expire_on_commit=False)


async def get_session() -> AsyncIterator[AsyncSession]:
    try:
        maker = get_sessionmaker()
    except RuntimeError as exc:  # DATABASE_URL not configured
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Database not configured") from exc
    async with maker() as session:
        yield session
