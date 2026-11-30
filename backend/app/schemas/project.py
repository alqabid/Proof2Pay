from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class ProjectCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    overview: str = Field(min_length=1)
    business_context: str | None = None
    problem_statement: str | None = None
    category: str = "Technology & Software"
    recommended_services: list[str] = []
    required_skills: list[str] = []
    deliverables: list[str] = []
    country: str = "Ghana"
    currency: str = "USD"
    budget_min: float | None = Field(default=None, ge=0)
    budget_max: float | None = Field(default=None, ge=0)
    duration_weeks: int = Field(default=4, ge=1, le=52)
    ai_generated: bool = False
    client_business: str | None = None


class ProjectUpdateRequest(BaseModel):
    title: str | None = None
    overview: str | None = None
    budget_min: float | None = Field(default=None, ge=0)
    budget_max: float | None = Field(default=None, ge=0)
    duration_weeks: int | None = Field(default=None, ge=1, le=52)


class ProjectOut(BaseModel):
    id: str
    client_id: str
    client_name: Optional[str] = None
    client_business: Optional[str] = None
    client_avatar_url: Optional[str] = None
    title: str
    overview: str
    business_context: Optional[str] = None
    problem_statement: Optional[str] = None
    category: str
    recommended_services: list[str]
    required_skills: list[str]
    deliverables: list[str] = []
    country: str
    currency: str
    budget_min: Optional[float] = None
    budget_max: Optional[float] = None
    duration_weeks: int
    status: str
    ai_generated: bool
    client_approved: bool
    applicant_count: int = 0
    created_at: Optional[datetime | str] = None

    model_config = {"from_attributes": True}


class ApplicationCreateRequest(BaseModel):
    cover_note: str = Field(min_length=10)
    proposed_budget: float = Field(gt=0)
    currency: str = "USD"
    estimated_weeks: int = Field(default=4, ge=1, le=52)


class ApplicationDecisionRequest(BaseModel):
    status: str  # shortlisted | accepted | declined


class ApplicationOut(BaseModel):
    id: str
    project_id: str
    contributor_id: str
    cover_note: str
    proposed_budget: float
    currency: str
    estimated_weeks: int
    status: str

    model_config = {"from_attributes": True}
