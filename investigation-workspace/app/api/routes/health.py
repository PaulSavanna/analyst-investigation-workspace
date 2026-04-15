from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.deps import get_app_settings
from app.core.config import Settings
from app.schemas.workspace import HealthStatus

router = APIRouter(tags=["health"])

AppSettings = Annotated[Settings, Depends(get_app_settings)]


@router.get("/health", response_model=HealthStatus)
def healthcheck(settings: AppSettings) -> HealthStatus:
    return HealthStatus(
        status="ok",
        app_name=settings.app_name,
        environment=settings.app_env,
    )
