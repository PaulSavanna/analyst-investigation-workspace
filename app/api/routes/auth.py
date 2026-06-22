from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import AppSettings, get_app_settings, require_token
from app.core.config import Settings
from app.schemas.workspace import LoginRequest, LoginResponse
from app.services.auth import authenticate_demo_user, issue_access_token

router = APIRouter(tags=["auth"])

AppSettingsAlias = Annotated[Settings, Depends(get_app_settings)]


@router.post("/auth/login", response_model=LoginResponse)
def login(payload: LoginRequest, settings: AppSettingsAlias) -> LoginResponse:
    if not authenticate_demo_user(payload=payload, settings=settings):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials.",
        )

    token, expires_at = issue_access_token(payload.username, settings)
    return LoginResponse(access_token=token, expires_at=expires_at)


@router.get("/auth/me", dependencies=[Depends(require_token)])
def current_session(settings: AppSettings) -> dict[str, str | bool]:
    return {
        "username": settings.app_demo_username,
        "app_name": settings.app_name,
        "environment": settings.app_env,
        "demo_mode": True,
    }
