from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta

from app.core.config import Settings
from app.schemas.workspace import LoginRequest


def authenticate_demo_user(payload: LoginRequest, settings: Settings) -> bool:
    username_matches = secrets.compare_digest(payload.username, settings.app_demo_username)
    password_matches = secrets.compare_digest(payload.password, settings.app_demo_password)
    return username_matches and password_matches


def _sign(username: str, expires_at: int, settings: Settings) -> str:
    message = f"{username}:{expires_at}".encode()
    secret = settings.auth_secret.encode("utf-8")
    return hmac.new(secret, message, hashlib.sha256).hexdigest()


def issue_access_token(
    username: str,
    settings: Settings,
    now: datetime | None = None,
) -> tuple[str, datetime]:
    current_time = now or datetime.now(tz=UTC)
    expires_at = current_time + timedelta(seconds=settings.auth_token_ttl_seconds)
    expires_at_ts = int(expires_at.timestamp())
    signature = _sign(username, expires_at_ts, settings)
    token = base64.urlsafe_b64encode(f"{username}:{expires_at_ts}:{signature}".encode()).decode("ascii")
    return token, expires_at


def verify_access_token(token: str, settings: Settings, now: datetime | None = None) -> bool:
    try:
        decoded = base64.urlsafe_b64decode(token.encode("ascii")).decode("utf-8")
        username, expires_at_raw, signature = decoded.split(":", 2)
        expires_at = int(expires_at_raw)
    except (ValueError, UnicodeDecodeError):
        return False

    expected_signature = _sign(username, expires_at, settings)
    if not secrets.compare_digest(signature, expected_signature):
        return False

    current_time = now or datetime.now(tz=UTC)
    return expires_at >= int(current_time.timestamp())
