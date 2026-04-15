from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_token
from app.schemas.workspace import JobOut
from app.services.workspace import InvalidJobRetryError, get_job, list_jobs, retry_job

router = APIRouter(prefix="/jobs", tags=["jobs"], dependencies=[Depends(require_token)])

DatabaseSession = Annotated[Session, Depends(get_db)]


@router.get("", response_model=list[JobOut])
def get_jobs(db: DatabaseSession) -> list[JobOut]:
    return list_jobs(db)


@router.post("/{job_id}/retry", response_model=JobOut)
def post_job_retry(job_id: int, db: DatabaseSession) -> JobOut:
    job = get_job(db=db, job_id=job_id)
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job not found.",
        )

    try:
        return retry_job(db=db, job=job)
    except InvalidJobRetryError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
