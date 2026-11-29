from datetime import date
from typing import Optional

from sqlalchemy import JSON, Boolean, Date, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class Project(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "projects"

    client_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    overview: Mapped[str] = mapped_column(Text, nullable=False)
    business_context: Mapped[Optional[str]] = mapped_column(Text)
    problem_statement: Mapped[Optional[str]] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(120), default="Technology & Software", index=True)
    recommended_services: Mapped[list] = mapped_column(JSON, default=list)
    required_skills: Mapped[list] = mapped_column(JSON, default=list)
    country: Mapped[str] = mapped_column(String(80), default="Ghana")
    currency: Mapped[str] = mapped_column(String(10), default="USD")
    budget_min: Mapped[Optional[float]] = mapped_column(Numeric(12, 2))
    budget_max: Mapped[Optional[float]] = mapped_column(Numeric(12, 2))
    duration_weeks: Mapped[int] = mapped_column(Integer, default=4)
    status: Mapped[str] = mapped_column(
        String(32), default="draft", index=True
    )  # draft | open | in_progress | in_review | completed | cancelled
    ai_generated: Mapped[bool] = mapped_column(Boolean, default=False)
    client_approved: Mapped[bool] = mapped_column(Boolean, default=False)


class ProjectRequirement(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "project_requirements"

    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"), index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    priority: Mapped[str] = mapped_column(String(30), default="must_have")


class ProjectDeliverable(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "project_deliverables"

    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    is_completed: Mapped[bool] = mapped_column(Boolean, default=False)


class ProjectMilestone(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "project_milestones"

    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    due_date: Mapped[Optional[date]] = mapped_column(Date)
    status: Mapped[str] = mapped_column(
        String(32), default="pending"
    )  # pending | in_progress | submitted | approved | revision_requested
    order_index: Mapped[int] = mapped_column(Integer, default=1)


class ProjectApplication(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "project_applications"

    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"), index=True, nullable=False)
    contributor_id: Mapped[str] = mapped_column(
        ForeignKey("users.id"), index=True, nullable=False
    )
    cover_note: Mapped[str] = mapped_column(Text, nullable=False)
    proposed_budget: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="USD")
    estimated_weeks: Mapped[int] = mapped_column(Integer, default=4)
    status: Mapped[str] = mapped_column(
        String(32), default="pending", index=True
    )  # pending | shortlisted | accepted | declined


class ProjectInvitation(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "project_invitations"

    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"), index=True, nullable=False)
    contributor_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    message: Mapped[Optional[str]] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(32), default="sent")


class ProjectEngagement(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "project_engagements"

    project_id: Mapped[str] = mapped_column(
        ForeignKey("projects.id"), unique=True, nullable=False
    )
    client_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    contributor_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    agreed_budget: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="USD")
    status: Mapped[str] = mapped_column(
        String(32), default="active"
    )  # active | completed | disputed | cancelled
