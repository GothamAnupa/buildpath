from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_session


async def test_health_ok(client):
    r = await client.get("/api/v1/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


async def test_ready_ok_when_database_reachable(client, sqlite_session_override):
    r = await client.get("/api/v1/health/ready")
    assert r.status_code == 200
    assert r.json() == {"status": "ok", "database": "up"}


async def test_ready_503_when_database_down(client, app):
    class BrokenSession(AsyncSession):
        async def execute(self, *a, **k):
            raise ConnectionError("db down")

    async def _broken():
        yield BrokenSession(bind=None)

    app.dependency_overrides[get_session] = _broken
    r = await client.get("/api/v1/health/ready")
    assert r.status_code == 503
    assert r.json()["database"] == "down"


async def test_validation_errors_use_uniform_body(client):
    r = await client.get("/api/v1/does-not-exist")
    assert r.status_code == 404
    assert set(r.json()) == {"code", "message", "details"}


async def test_ready_503_when_database_not_configured(client, monkeypatch):
    import app.db.session as session_mod
    from app.core.config import Settings

    session_mod.get_engine.cache_clear()
    session_mod.get_sessionmaker.cache_clear()
    monkeypatch.setattr(session_mod, "get_settings", lambda: Settings(_env_file=None))
    r = await client.get("/api/v1/health/ready")
    assert r.status_code == 503
    session_mod.get_engine.cache_clear()
    session_mod.get_sessionmaker.cache_clear()
