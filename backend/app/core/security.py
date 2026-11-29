"""Supabase JWT verification. Inert until SUPABASE_URL / SUPABASE_JWT_SECRET are configured."""

from dataclasses import dataclass
from functools import lru_cache

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import Settings, get_settings

_bearer = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class CurrentUser:
    id: str
    email: str | None = None


@lru_cache
def _jwks_client(url: str) -> jwt.PyJWKClient:
    return jwt.PyJWKClient(url, cache_keys=True)


def decode_token(token: str, settings: Settings) -> dict:
    """Verify signature, expiry and audience. Raises jwt.PyJWTError on failure."""
    if settings.supabase_jwt_secret:
        key: object = settings.supabase_jwt_secret
        algorithms = ["HS256"]
    elif settings.supabase_url:
        key = _jwks_client(settings.jwks_url).get_signing_key_from_jwt(token).key
        algorithms = ["RS256", "ES256"]
    else:
        raise jwt.InvalidTokenError("Authentication is not configured")
    return jwt.decode(
        token,
        key,
        algorithms=algorithms,
        audience=settings.supabase_jwt_audience,
        options={"require": ["exp", "sub"]},
    )


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
    settings: Settings = Depends(get_settings),
) -> CurrentUser:
    if creds is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing bearer token")
    try:
        claims = decode_token(creds.credentials, settings)
    except jwt.PyJWTError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token") from exc
    except Exception as exc:  # JWKS fetch failures etc.
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Unable to verify token") from exc
    return CurrentUser(id=claims["sub"], email=claims.get("email"))
