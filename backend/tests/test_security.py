import time

import jwt
import pytest
from fastapi import Depends, FastAPI
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings, get_settings
from app.core.errors import register_error_handlers
from app.core.security import CurrentUser, get_current_user
from tests.conftest import TEST_JWT_SECRET


@pytest.fixture
async def protected_client(settings: Settings):
    app = FastAPI()
    register_error_handlers(app)
    app.dependency_overrides[get_settings] = lambda: settings

    @app.get("/whoami")
    async def whoami(user: CurrentUser = Depends(get_current_user)):
        return {"id": user.id, "email": user.email}

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c


def _token(secret=TEST_JWT_SECRET, exp_offset=3600, aud="authenticated", sub="user-1"):
    claims = {"sub": sub, "aud": aud, "exp": int(time.time()) + exp_offset, "email": "a@b.co"}
    return jwt.encode(claims, secret, algorithm="HS256")


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


async def test_valid_token_returns_user(protected_client):
    r = await protected_client.get("/whoami", headers=_auth(_token()))
    assert r.status_code == 200
    assert r.json() == {"id": "user-1", "email": "a@b.co"}


async def test_missing_token_rejected(protected_client):
    assert (await protected_client.get("/whoami")).status_code == 401


async def test_expired_token_rejected(protected_client):
    r = await protected_client.get("/whoami", headers=_auth(_token(exp_offset=-10)))
    assert r.status_code == 401


async def test_forged_signature_rejected(protected_client):
    forged = _token(secret="another-secret-with-at-least-32-bytes!!!!")
    assert (await protected_client.get("/whoami", headers=_auth(forged))).status_code == 401


async def test_wrong_audience_rejected(protected_client):
    r = await protected_client.get("/whoami", headers=_auth(_token(aud="other")))
    assert r.status_code == 401


async def test_unconfigured_auth_rejects_everything():
    unconfigured = Settings(_env_file=None)
    app = FastAPI()
    register_error_handlers(app)
    app.dependency_overrides[get_settings] = lambda: unconfigured

    @app.get("/whoami")
    async def whoami(user: CurrentUser = Depends(get_current_user)):
        return {"id": user.id}

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        assert (await c.get("/whoami", headers=_auth(_token()))).status_code == 401


async def test_es256_token_verified_via_jwks(monkeypatch):
    """Production path: Supabase signs with ES256 and the backend fetches keys from JWKS."""
    from types import SimpleNamespace

    from cryptography.hazmat.primitives.asymmetric import ec

    import app.core.security as sec

    private = ec.generate_private_key(ec.SECP256R1())
    other = ec.generate_private_key(ec.SECP256R1())
    fake_client = SimpleNamespace(
        get_signing_key_from_jwt=lambda _t: SimpleNamespace(key=private.public_key())
    )
    monkeypatch.setattr(sec, "_jwks_client", lambda _url: fake_client)

    settings = Settings(supabase_url="https://example.supabase.co", _env_file=None)
    app = FastAPI()
    register_error_handlers(app)
    app.dependency_overrides[get_settings] = lambda: settings

    @app.get("/whoami")
    async def whoami(user: CurrentUser = Depends(get_current_user)):
        return {"id": user.id}

    claims = {"sub": "user-9", "aud": "authenticated", "exp": int(time.time()) + 600}
    good = jwt.encode(claims, private, algorithm="ES256", headers={"kid": "k1"})
    forged = jwt.encode(claims, other, algorithm="ES256", headers={"kid": "k1"})
    hs256 = jwt.encode(claims, "x" * 40, algorithm="HS256")  # alg-confusion attempt

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        assert (await c.get("/whoami", headers=_auth(good))).json() == {"id": "user-9"}
        assert (await c.get("/whoami", headers=_auth(forged))).status_code == 401
        assert (await c.get("/whoami", headers=_auth(hs256))).status_code == 401
