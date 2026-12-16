from typing import Literal

from pydantic import BaseModel, EmailStr, Field


class VacancyCreateRequest(BaseModel):
    """Request payload for publishing a new job vacancy."""

    poster_name: str = Field(min_length=2, max_length=150)
    company_name: str | None = None
    post_as: Literal["company", "personal"] = "company"
    poster_avatar_url: str | None = None
    title: str = Field(min_length=2, max_length=200)
    category: str = "Technology & Software"
    employment_type: str = "Full-time"
    work_mode: str = "Remote"
    location: str = "Pan-African Remote"
    salary_min: float | None = Field(default=None, ge=0)
    salary_max: float | None = Field(default=None, ge=0)
    currency: str = "USD"
    pay_period: str = "month"
    summary: str = Field(min_length=5)
    requirements: list[str] = []
    responsibilities: list[str] = []
    application_deadline: str | None = None


class VacancyOut(BaseModel):
    """Serialized job vacancy returned by Hiring API endpoints."""

    id: str
    poster_id: str | None = None
    poster_name: str
    company_name: str | None = None
    post_as: str
    poster_avatar_url: str | None = None
    title: str
    category: str
    employment_type: str
    work_mode: str
    location: str
    salary_min: float | None = None
    salary_max: float | None = None
    currency: str
    pay_period: str
    summary: str
    requirements: list[str]
    responsibilities: list[str]
    application_deadline: str | None = None
    status: str
    applicant_count: int = 0
    created_at: str = ""


class VacancyApplicationCreateRequest(BaseModel):
    """Candidate application payload for a job vacancy."""

    applicant_name: str = Field(min_length=2, max_length=150)
    applicant_email: EmailStr
    applicant_phone: str | None = None
    location: str = ""
    portfolio_or_cv_url: str | None = None
    cover_note: str = Field(min_length=5)


class VacancyApplicationOut(BaseModel):
    """Serialized vacancy application record."""

    id: str
    vacancy_id: str
    applicant_id: str | None = None
    applicant_name: str
    applicant_email: str
    applicant_phone: str | None = None
    applicant_avatar_url: str | None = None
    applicant_verified_pow_count: int = 0
    location: str = ""
    portfolio_or_cv_url: str | None = None
    cover_note: str
    status: str
    created_at: str = ""


class ApplicationStatusUpdateRequest(BaseModel):
    """Employer decision payload for updating a candidate's application status."""

    status: Literal["pending", "shortlisted", "hired", "declined"]


class ApplicationStatusOut(BaseModel):
    """Response payload after updating an application status."""

    id: str
    status: str
