from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.workspace import CaseEvent, DiagnosticLog, InvestigationCase, JobRecord
from app.schemas.workspace import CaseCreate, CaseEventCreate, CaseStatus, JobStatus


class InvalidJobRetryError(ValueError):
    """Raised when a job retry is requested for a non-failed job."""


def list_cases(db: Session) -> list[InvestigationCase]:
    statement = select(InvestigationCase).order_by(
        InvestigationCase.created_at.desc(),
        InvestigationCase.id.desc(),
    )
    return list(db.scalars(statement))


def create_case(db: Session, payload: CaseCreate) -> InvestigationCase:
    row = InvestigationCase(
        title=payload.title,
        subject=payload.subject,
        severity=payload.severity.value,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def get_case(db: Session, case_id: int) -> InvestigationCase | None:
    return db.get(InvestigationCase, case_id)


def update_case_status(db: Session, case: InvestigationCase, status: CaseStatus) -> InvestigationCase:
    case.status = status.value
    db.add(case)
    db.commit()
    db.refresh(case)
    return case


def list_case_events(db: Session, case_id: int) -> list[CaseEvent]:
    statement = select(CaseEvent).where(CaseEvent.case_id == case_id).order_by(
        CaseEvent.created_at.asc(),
        CaseEvent.id.asc(),
    )
    return list(db.scalars(statement))


def create_case_event(db: Session, case_id: int, payload: CaseEventCreate) -> CaseEvent:
    event = CaseEvent(
        case_id=case_id,
        event_type=payload.event_type,
        details=payload.details,
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


def list_logs(db: Session, limit: int) -> list[DiagnosticLog]:
    statement = select(DiagnosticLog).order_by(
        DiagnosticLog.created_at.desc(),
        DiagnosticLog.id.desc(),
    ).limit(limit)
    return list(db.scalars(statement))


def list_jobs(db: Session) -> list[JobRecord]:
    statement = select(JobRecord).order_by(JobRecord.updated_at.desc(), JobRecord.id.desc())
    return list(db.scalars(statement))


def get_job(db: Session, job_id: int) -> JobRecord | None:
    return db.get(JobRecord, job_id)


def retry_job(db: Session, job: JobRecord) -> JobRecord:
    if job.status != JobStatus.failed.value:
        raise InvalidJobRetryError("Only failed jobs can be retried.")

    job.status = JobStatus.queued.value
    job.last_error = ""
    job.updated_at = datetime.now(tz=UTC)
    db.add(job)
    db.commit()
    db.refresh(job)
    return job
