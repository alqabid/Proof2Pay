from datetime import datetime
from pydantic import BaseModel, Field


class PortfolioItemSchema(BaseModel):
    id: str | None = None
    title: str
    description: str
    skills_used: list[str] = []
    link: str | None = None
    github_url: str | None = None
    image_url: str | None = None
    preview_title: str | None = None
    preview_description: str | None = None
    preview_image: str | None = None
    preview_domain: str | None = None
    category: str = "Personal Build"
    ai_structured: bool = False


class LinkPreviewRequest(BaseModel):
    url: str = Field(min_length=4, max_length=512)


class LinkPreviewResponse(BaseModel):
    url: str
    domain: str
    title: str
    description: str
    image_url: str | None = None


class WorkStructureRequest(BaseModel):
    work_field: str = Field(min_length=2, max_length=120)
    raw_notes: str = Field(min_length=10)
    github_url: str | None = None
    live_url: str | None = None


class WorkStructureResponse(BaseModel):
    title: str
    description: str
    category: str
    skills_used: list[str] = []
    github_url: str | None = None
    link: str | None = None
    ai_structured: bool = True


class UserUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    country: str | None = None
    city: str | None = None
    avatar_url: str | None = None
    business_name: str | None = None
    display_as: str | None = None


class ContributorProfileUpdate(BaseModel):
    headline: str | None = Field(default=None, max_length=200)
    bio: str | None = None
    cover_image_url: str | None = None
    primary_field: str | None = None
    offered_fields: list[str] | None = None
    background_type: str | None = None
    availability: str | None = None
    hourly_rate_usd: float | None = Field(default=None, ge=0)
    preferred_location: str | None = None
    skills: list[str] | None = None
    qualifications: list[str] | None = None
    interests: list[str] | None = None
    social_links: dict[str, str] | None = None
    portfolio_items: list[PortfolioItemSchema] | None = None
    resume_filename: str | None = None
    resume_text: str | None = None


class ResumeTextParseRequest(BaseModel):
    resume_text: str = Field(min_length=20)
    filename: str = "resume.txt"
    save_to_profile: bool = True


class ResumeParseResponse(BaseModel):
    headline: str
    bio: str
    background_type: str
    skills: list[str] = []
    interests: list[str] = []
    qualifications: list[str] = []
    portfolio_items: list[PortfolioItemSchema] = []
    extracted_text: str
    saved: bool = False


class ContributorProfileOut(BaseModel):
    id: str
    user_id: str
    full_name: str
    country: str
    city: str
    avatar_url: str | None = None
    cover_image_url: str | None = None
    headline: str
    bio: str
    primary_field: str | None = None
    offered_fields: list[str] = []
    background_type: str
    availability: str
    hourly_rate_usd: float | None = None
    completed_projects_count: int
    reliability_score: float
    skills: list[str] = []
    qualifications: list[str] = []
    interests: list[str] = []
    social_links: dict[str, str] = {}
    portfolio_items: list[PortfolioItemSchema] = []
    resume_filename: str | None = None
    resume_text: str | None = None
    resume_updated_at: datetime | None = None
    has_resume: bool = False
    match_score: float | None = None
    match_reason: str | None = None
