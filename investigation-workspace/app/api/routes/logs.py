from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_token
from app.schemas.workspace import DiagnosticLogOut
from app.services.workspace import list_logs

router = APIRouter(prefix="/logs", tags=["logs"], dependencies=[Depends(require_token)])

DatabaseSession = Annotated[Session, Depends(get_db)]


@router.get("", response_model=list[DiagnosticLogOut])
def get_logs(
    db: DatabaseSession,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[DiagnosticLogOut]:
    return list_logs(db=db, limit=limit)
