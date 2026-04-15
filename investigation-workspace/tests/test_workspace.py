from __future__ import annotations

from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.services.auth import issue_access_token, verify_access_token


@pytest.fixture()
def client(tmp_path: Path) -> TestClient:
    settings = Settings(
        database_url=f"sqlite:///{tmp_path / 'test.db'}",
        seed_demo_data=True,
        cors_origins=["http://localhost:5174"],
    )
    app = create_app(settings=settings)

    with TestClient(app) as test_client:
        yield test_client


def auth_headers(settings: Settings) -> dict[str, str]:
    token, _ = issue_access_token(settings.app_demo_username, settings)
    return {"Authorization": f"Bearer {token}"}


def test_health_endpoint_returns_application_metadata(client: TestClient) -> None:
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["environment"] == "development"


def test_login_returns_signed_token_for_valid_credentials(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/login",
        json={"username": "analyst", "password": "change-me"},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["token_type"] == "bearer"
    assert payload["demo_mode"] is True
    assert payload["expires_at"]
    assert verify_access_token(payload["access_token"], client.app.state.settings)


def test_login_rejects_invalid_credentials(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/login",
        json={"username": "analyst", "password": "wrong"},
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid credentials."


def test_signed_tokens_expire(client: TestClient) -> None:
    settings = client.app.state.settings
    token, _ = issue_access_token(
        settings.app_demo_username,
        settings,
        now=datetime.now(tz=UTC) - timedelta(hours=9),
    )

    response = client.get("/api/v1/cases", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid bearer token."


def test_cases_endpoint_requires_authorization(client: TestClient) -> None:
    response = client.get("/api/v1/cases")

    assert response.status_code == 401


def test_seeded_cases_are_returned(client: TestClient) -> None:
    response = client.get("/api/v1/cases", headers=auth_headers(client.app.state.settings))

    assert response.status_code == 200
    payload = response.json()
    assert len(payload) >= 3
    assert {item["title"] for item in payload} >= {
        "Entity resolution review for Solstice Shipping",
        "Counterparty review for Northern Terminal",
        "Escalated payment network alert",
    }


def test_create_case_validates_payload_and_persists_record(client: TestClient) -> None:
    headers = auth_headers(client.app.state.settings)

    invalid_response = client.post(
        "/api/v1/cases",
        headers=headers,
        json={"title": "abc", "subject": "X", "severity": "medium"},
    )
    assert invalid_response.status_code == 422

    whitespace_response = client.post(
        "/api/v1/cases",
        headers=headers,
        json={"title": "    ", "subject": "Orchid Imports", "severity": "medium"},
    )
    assert whitespace_response.status_code == 422

    response = client.post(
        "/api/v1/cases",
        headers=headers,
        json={"title": "  Follow-up review  ", "subject": "  Orchid Imports  ", "severity": "critical"},
    )

    assert response.status_code == 201
    payload = response.json()
    assert payload["title"] == "Follow-up review"
    assert payload["subject"] == "Orchid Imports"
    assert payload["severity"] == "critical"


def test_case_status_can_be_updated(client: TestClient) -> None:
    headers = auth_headers(client.app.state.settings)
    case_id = client.get("/api/v1/cases", headers=headers).json()[0]["id"]

    response = client.patch(
        f"/api/v1/cases/{case_id}/status",
        headers=headers,
        json={"status": "resolved"},
    )

    assert response.status_code == 200
    assert response.json()["status"] == "resolved"


def test_case_events_404_for_unknown_case(client: TestClient) -> None:
    headers = auth_headers(client.app.state.settings)
    response = client.get("/api/v1/cases/999/events", headers=headers)

    assert response.status_code == 404
    assert response.json()["detail"] == "Case not found."


def test_case_event_payload_rejects_whitespace_only_content(client: TestClient) -> None:
    headers = auth_headers(client.app.state.settings)
    case_id = client.get("/api/v1/cases", headers=headers).json()[0]["id"]

    response = client.post(
        f"/api/v1/cases/{case_id}/events",
        headers=headers,
        json={"event_type": "  ", "details": "   "},
    )

    assert response.status_code == 422


def test_retry_job_moves_failed_job_to_queue(client: TestClient) -> None:
    headers = auth_headers(client.app.state.settings)
    jobs_response = client.get("/api/v1/jobs", headers=headers)
    failed_job = next(job for job in jobs_response.json() if job["status"] == "failed")

    response = client.post(f"/api/v1/jobs/{failed_job['id']}/retry", headers=headers)

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "queued"
    assert payload["last_error"] == ""


def test_retry_job_rejects_succeeded_job(client: TestClient) -> None:
    headers = auth_headers(client.app.state.settings)
    jobs_response = client.get("/api/v1/jobs", headers=headers)
    succeeded_job = next(job for job in jobs_response.json() if job["status"] == "succeeded")

    response = client.post(f"/api/v1/jobs/{succeeded_job['id']}/retry", headers=headers)

    assert response.status_code == 409
    assert response.json()["detail"] == "Only failed jobs can be retried."


def test_retry_job_rejects_non_retryable_status(client: TestClient) -> None:
    headers = auth_headers(client.app.state.settings)
    jobs_response = client.get("/api/v1/jobs", headers=headers)
    failed_job = next(job for job in jobs_response.json() if job["status"] == "failed")
    client.post(f"/api/v1/jobs/{failed_job['id']}/retry", headers=headers)

    second_response = client.post(f"/api/v1/jobs/{failed_job['id']}/retry", headers=headers)

    assert second_response.status_code == 409
    assert second_response.json()["detail"] == "Only failed jobs can be retried."


def test_logs_endpoint_respects_limit(client: TestClient) -> None:
    response = client.get("/api/v1/logs?limit=1", headers=auth_headers(client.app.state.settings))

    assert response.status_code == 200
    assert len(response.json()) == 1
