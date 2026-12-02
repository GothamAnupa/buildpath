import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.core.config import Settings, get_settings
from app.db.session import get_session
from app.main import create_app

TEST_JWT_SECRET = "test-secret-with-at-least-32-bytes-length!!"


@pytest.fixture
def settings() -> Settings:
    return Settings(
        supabase_jwt_secret=TEST_JWT_SECRET,
        supabase_url="https://example.supabase.co",
        database_url="",
        _env_file=None,
    )


@pytest.fixture
def app(settings):
    application = create_app()
    application.dependency_overrides[get_settings] = lambda: settings
    return application


@pytest.fixture
async def client(app):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c


@pytest.fixture
async def sqlite_session_override(app):
    """In-memory SQLite stands in for Postgres for connectivity tests."""
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    maker = async_sessionmaker(engine, expire_on_commit=False)

    async def _get_session():
        async with maker() as session:
            yield session

    app.dependency_overrides[get_session] = _get_session
    yield
    await engine.dispose()


@pytest.fixture
async def db_app(app):
    """App wired to a shared in-memory SQLite DB with all tables created."""
    from sqlalchemy.pool import StaticPool

    from app import models as _models  # noqa: F401
    from app.db.base import Base

    engine = create_async_engine(
        "sqlite+aiosqlite://",
        poolclass=StaticPool,
        connect_args={"check_same_thread": False},
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    maker = async_sessionmaker(engine, expire_on_commit=False)

    async def _get_session():
        async with maker() as session:
            yield session

    app.dependency_overrides[get_session] = _get_session
    yield app
    await engine.dispose()


@pytest.fixture
async def db_client(db_app):
    async with AsyncClient(transport=ASGITransport(app=db_app), base_url="http://test") as c:
        yield c


def make_token(sub: str, secret: str = TEST_JWT_SECRET, exp_offset: int = 3600) -> str:
    import time

    import jwt

    claims = {"sub": sub, "aud": "authenticated", "exp": int(time.time()) + exp_offset}
    return jwt.encode(claims, secret, algorithm="HS256")


USER_A = "11111111-1111-4111-8111-111111111111"
USER_B = "22222222-2222-4222-8222-222222222222"


def auth(user: str = USER_A) -> dict:
    return {"Authorization": f"Bearer {make_token(user)}"}
