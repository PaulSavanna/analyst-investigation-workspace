from __future__ import annotations

from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.db.session import Base
from app.models.workspace import CaseEvent, DiagnosticLog, InvestigationCase, JobRecord


def init_database(
    engine: Engine,
    session_factory: sessionmaker[Session],
    seed_demo_data: bool,
) -> None:
    Base.metadata.create_all(bind=engine)
    if seed_demo_data:
        seed_demo_records(session_factory=session_factory)


def seed_demo_records(session_factory: sessionmaker[Session]) -> None:
    with session_factory() as db:
        case_exists = db.scalar(select(InvestigationCase.id).limit(1))
        if case_exists is not None:
            return

        now = datetime.now(tz=UTC)

        cases = [
            InvestigationCase(
                title="Entity resolution review for Solstice Shipping",
                subject="Solstice Shipping BV",
                severity="critical",
                status="open",
                created_at=now - timedelta(hours=2),
            ),
            InvestigationCase(
                title="Counterparty review for Northern Terminal",
                subject="Northern Terminal LLC",
                severity="high",
                status="in_review",
                created_at=now - timedelta(hours=5),
            ),
            InvestigationCase(
                title="Escalated payment network alert",
                subject="Meridian Transfer Group",
                severity="medium",
                status="open",
                created_at=now - timedelta(days=1, hours=3),
            ),
        ]
        db.add_all(cases)
        db.flush()

        db.add_all(
            [
                CaseEvent(
                    case_id=cases[0].id,
                    event_type="watchlist_hit",
                    details="Ownership screening surfaced a high-confidence sanctions alias match.",
                    created_at=now - timedelta(hours=1, minutes=50),
                ),
                CaseEvent(
                    case_id=cases[0].id,
                    event_type="manual_escalation",
                    details="Escalated for analyst review after corporate registry mismatch.",
                    created_at=now - timedelta(hours=1, minutes=12),
                ),
                CaseEvent(
                    case_id=cases[1].id,
                    event_type="screening_started",
                    details="Automated screening initiated.",
                    created_at=now - timedelta(hours=4, minutes=55),
                ),
                CaseEvent(
                    case_id=cases[1].id,
                    event_type="risk_flag",
                    details="Sanctions similarity requires analyst review.",
                    created_at=now - timedelta(hours=4, minutes=28),
                ),
                CaseEvent(
                    case_id=cases[2].id,
                    event_type="transaction_cluster_detected",
                    details="Payment graph analysis detected an unusual concentration pattern.",
                    created_at=now - timedelta(days=1, hours=2, minutes=40),
                ),
            ]
        )

        db.add_all(
            [
                DiagnosticLog(
                    trace_id="trace-1042",
                    level="ERROR",
                    component="counterparty-adapter",
                    message="Partner registry connector timed out while requesting corporate ownership data.",
                    created_at=now - timedelta(minutes=11),
                ),
                DiagnosticLog(
                    trace_id="trace-1041",
                    level="WARNING",
                    component="job-runner",
                    message="Retry budget for litigation enrichment dropped below the configured threshold.",
                    created_at=now - timedelta(minutes=18),
                ),
                DiagnosticLog(
                    trace_id="trace-1040",
                    level="INFO",
                    component="case-service",
                    message="Analyst reassigned the Solstice Shipping case to enhanced review.",
                    created_at=now - timedelta(minutes=24),
                ),
                DiagnosticLog(
                    trace_id="trace-1039",
                    level="INFO",
                    component="case-service",
                    message="Northern Terminal event history loaded successfully.",
                    created_at=now - timedelta(minutes=37),
                ),
                DiagnosticLog(
                    trace_id="trace-1038",
                    level="DEBUG",
                    component="search-indexer",
                    message="Refreshed fuzzy-match cache for 128 screening aliases.",
                    created_at=now - timedelta(minutes=51),
                ),
            ]
        )

        db.add_all(
            [
                JobRecord(
                    job_name="re-screen-solstice-shipping",
                    status="failed",
                    last_error="Remote source timeout while fetching beneficial ownership data.",
                    updated_at=now - timedelta(minutes=7),
                ),
                JobRecord(
                    job_name="refresh-meridian-network-profile",
                    status="running",
                    last_error="",
                    updated_at=now - timedelta(minutes=21),
                ),
                JobRecord(
                    job_name="nightly-watchlist-sync",
                    status="succeeded",
                    last_error="",
                    updated_at=now - timedelta(hours=1, minutes=4),
                ),
            ]
        )
        db.commit()
