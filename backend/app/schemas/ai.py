from typing import Literal
from pydantic import BaseModel, Field


class BusinessRequestIn(BaseModel):
    description: str = Field(min_length=8, max_length=4000)
    country: str = "Ghana"
    currency: str | None = None
    user_budget: float | None = Field(default=None, ge=0)


class RecommendedServiceItem(BaseModel):
    service: str
    reason: str


class BudgetEstimateOut(BaseModel):
    minimum: float | None = None
    maximum: float | None = None
    currency: str
    source_type: Literal[
        "verified_market_data",
        "indicative_estimate",
        "user_provided_budget",
        "unknown_pricing",
    ]
    confidence: Literal["high", "medium", "low", "insufficient_market_data"]
    factors: list[str] = []


class AIAnalysisOut(BaseModel):
    analysis_id: str
    original_request: str
    business_type: str
    identified_problem: str
    business_objective: str
    recommended_services: list[RecommendedServiceItem]
    required_skills: list[str]
    suggested_deliverables: list[str]
    missing_information: list[str]
    project_ready: bool


class ProjectTrackOut(BaseModel):
    """Independent specialist project split from a multi-discipline business pitch."""

    track_id: str
    category: str
    title: str
    overview: str
    services: list[str]
    required_skills: list[str]
    deliverables: list[str]
    budget_min: float
    budget_max: float
    duration_weeks: int
    why_separate: str


class GeneratedProjectOut(AIAnalysisOut):
    project_title: str
    project_overview: str
    estimated_duration_weeks_min: int
    estimated_duration_weeks_max: int
    budget_estimate: BudgetEstimateOut
    clarification_questions: list[str]
    assumptions: list[str]
    project_tracks: list[ProjectTrackOut] = []


class ClarificationIn(BaseModel):
    analysis_id: str
    answers: dict[str, str]
    country: str = "Ghana"


class MatchContributorsRequest(BaseModel):
    project_id: str
    limit: int = Field(default=10, ge=1, le=50)


class AIChatMessageIn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class AIChatAttachmentIn(BaseModel):
    filename: str = Field(default="attachment", max_length=180)
    mime_type: Literal["image/jpeg", "image/png", "image/webp", "application/pdf"]
    data_base64: str = Field(min_length=16, max_length=6_000_000)


class CurrentTrackIn(BaseModel):
    track_id: str
    category: str
    title: str
    overview: str = ""
    services: list[str] = []
    required_skills: list[str] = []
    deliverables: list[str] = []
    budget_min: float = 0
    budget_max: float = 0
    duration_weeks: int = 1
    included: bool = True


class AIChatRequestIn(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[AIChatMessageIn] = Field(default_factory=list, max_length=24)
    country: str = "Ghana"
    currency: str | None = None
    current_analysis_id: str | None = None
    current_tracks: list[CurrentTrackIn] = Field(default_factory=list, max_length=10)
    attachment: AIChatAttachmentIn | None = None


class AIChatResponseOut(BaseModel):
    reply: str
    intent: Literal[
        "greeting",
        "discovery",
        "platform_help",
        "business_advice",
        "off_topic",
        "project_brief",
        "refinement",
    ]
    suggested_replies: list[str] = []
    brief: GeneratedProjectOut | None = None
    ai_provider: str = "smart_engine"
    model_used: str | None = None
