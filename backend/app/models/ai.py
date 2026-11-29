from typing import Optional

from sqlalchemy import JSON, Boolean, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class ModelVersion(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "model_versions"

    name: Mapped[str] = mapped_column(String(120), nullable=False)
    version_tag: Mapped[str] = mapped_column(String(60), nullable=False)
    base_model: Mapped[str] = mapped_column(String(120), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class AIRequest(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "ai_requests"

    user_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id"), index=True)
    endpoint: Mapped[str] = mapped_column(String(80), nullable=False)
    raw_input: Mapped[str] = mapped_column(Text, nullable=False)
    country: Mapped[str] = mapped_column(String(80), default="Ghana")


class AIResponse(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "ai_responses"

    ai_request_id: Mapped[str] = mapped_column(
        ForeignKey("ai_requests.id"), index=True, nullable=False
    )
    model_version_id: Mapped[Optional[str]] = mapped_column(ForeignKey("model_versions.id"))
    structured_output: Mapped[dict] = mapped_column(JSON, default=dict)
    latency_ms: Mapped[int] = mapped_column(Integer, default=0)


class AISuggestion(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "ai_suggestions"

    ai_response_id: Mapped[str] = mapped_column(
        ForeignKey("ai_responses.id"), index=True, nullable=False
    )
    suggestion_type: Mapped[str] = mapped_column(String(50), nullable=False)
    value: Mapped[str] = mapped_column(String(255), nullable=False)
    reason: Mapped[Optional[str]] = mapped_column(Text)


class AIFeedback(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "ai_feedback"

    ai_response_id: Mapped[str] = mapped_column(
        ForeignKey("ai_responses.id"), index=True, nullable=False
    )
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)
    was_helpful: Mapped[bool] = mapped_column(Boolean, default=True)
    notes: Mapped[Optional[str]] = mapped_column(Text)
