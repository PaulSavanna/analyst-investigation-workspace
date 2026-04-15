from __future__ import annotations

from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field, field_validator


class CaseSeverity(StrEnum):
    low = "low"
    medium = "medium"
    high = "high"
    critical = "critical"


class CaseStatus(StrEnum):
    open = "open"
    in_review = "in_review"
    resolved = "resolved"


class JobStatus(StrEnum):
    queued = "queued"
    running = "running"
    failed = "failed"
    succeeded = "succeeded"


class LogLevel(StrEnum):
    debug = "DEBUG"
    info = "INFO"
    warning = "WARNING"
    error = "ERROR"


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=100)

    @field_validator("username", mode="before")
    @classmethod
    def strip_username(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_at: datetime | None = None
    demo_mode: bool = True


class HealthStatus(BaseModel):
    status: str
    app_name: str
    environment: str


class CaseCreate(BaseModel):
    title: str = Field(min_length=4, max_length=255)
    subject: str = Field(min_length=2, max_length=255)
    severity: CaseSeverity = CaseSeverity.medium

    @field_validator("title", "subject", mode="before")
    @classmethod
    def strip_text_fields(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class CaseStatusUpdate(BaseModel):
    status: CaseStatus


class CaseEventCreate(BaseModel):
    event_type: str = Field(min_length=2, max_length=64)
    details: str = Field(min_length=4, max_length=5000)

    @field_validator("event_type", "details", mode="before")
    @classmethod
    def strip_text_fields(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class CaseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    subject: str
    severity: CaseSeverity
    status: CaseStatus
    created_at: datetime


class CaseEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    case_id: int
    event_type: str
    details: str
    created_at: datetime


class DiagnosticLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    trace_id: str
    level: LogLevel
    component: str
    message: str
    created_at: datetime


class JobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    job_name: str
    status: JobStatus
    last_error: str
    updated_at: datetime
