from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_token
from app.schemas.workspace import (
    CaseCreate,
    CaseEventCreate,
    CaseEventOut,
    CaseOut,
    CaseStatusUpdate,
)
from app.services.workspace import (
    create_case,
    create_case_event,
    get_case,
    list_case_events,
    list_cases,
    update_case_status,
)

router = APIRouter(prefix="/cases", tags=["cases"], dependencies=[Depends(require_token)])

DatabaseSession = Annotated[Session, Depends(get_db)]


@router.get("", response_model=list[CaseOut])
def get_cases(db: DatabaseSession) -> list[CaseOut]:
    return list_cases(db)


@router.post("", response_model=CaseOut, status_code=status.HTTP_201_CREATED)
def post_case(payload: CaseCreate, db: DatabaseSession) -> CaseOut:
    return create_case(db=db, payload=payload)


@router.patch("/{case_id}/status", response_model=CaseOut)
def patch_case_status(case_id: int, payload: CaseStatusUpdate, db: DatabaseSession) -> CaseOut:
    case = get_case(db=db, case_id=case_id)
    if case is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Case not found.",
        )
    return update_case_status(db=db, case=case, status=payload.status)


@router.get("/{case_id}/events", response_model=list[CaseEventOut])
def get_case_events(case_id: int, db: DatabaseSession) -> list[CaseEventOut]:
    if get_case(db=db, case_id=case_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Case not found.",
        )

    return list_case_events(db=db, case_id=case_id)


@router.post(
    "/{case_id}/events",
    response_model=CaseEventOut,
    status_code=status.HTTP_201_CREATED,
)
def post_case_event(
    case_id: int,
    payload: CaseEventCreate,
    db: DatabaseSession,
) -> CaseEventOut:
    case = get_case(db=db, case_id=case_id)
    if case is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Case not found.",
        )

    return create_case_event(db=db, case_id=case.id, payload=payload)
