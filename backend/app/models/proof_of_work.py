from datetime import date
from typing import Optional

from sqlalchemy import JSON, Date, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class ProofOfWork(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Verifiable work record generated upon client-approved project completion."""

    __tablename__ = "proof_of_work"

    contributor_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"), index=True, nullable=False)
    client_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)
    project_title: Mapped[str] = mapped_column(String(200), nullable=False)
    client_or_organisation: Mapped[str] = mapped_column(String(180), nullable=False)
    role_performed: Mapped[str] = mapped_column(String(120), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    skills_demonstrated: Mapped[list] = mapped_column(JSON, default=list)
    deliverables: Mapped[list] = mapped_column(JSON, default=list)
    completion_date: Mapped[date] = mapped_column(Date, nullable=False)
    verification_status: Mapped[str] = mapped_column(
        String(40), default="pending_client_approval", index=True
    )  # pending_client_approval | verified
    client_feedback: Mapped[Optional[str]] = mapped_column(Text)


class ProofOfWorkEvidence(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "proof_of_work_evidence"

    proof_of_work_id: Mapped[str] = mapped_column(
        ForeignKey("proof_of_work.id"), index=True, nullable=False
    )
    evidence_type: Mapped[str] = mapped_column(String(50), default="deliverable_link")
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    url_or_key: Mapped[str] = mapped_column(String(512), nullable=False)


class VerificationRecord(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Explicit human/platform verification audit; AI never sets verified=True."""

    __tablename__ = "verification_records"

    proof_of_work_id: Mapped[str] = mapped_column(
        ForeignKey("proof_of_work.id"), index=True, nullable=False
    )
    verified_by_user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)
    verification_method: Mapped[str] = mapped_column(String(60), default="client_signoff")
    notes: Mapped[Optional[str]] = mapped_column(Text)


class Certificate(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Branded Proof2Pay completion certificate issued when a project is approved."""

    __tablename__ = "certificates"

    proof_of_work_id: Mapped[str] = mapped_column(
        ForeignKey("proof_of_work.id"), unique=True, index=True, nullable=False
    )
    contributor_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"), index=True, nullable=False)
    certificate_number: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    recipient_name: Mapped[str] = mapped_column(String(150), nullable=False)
    project_title: Mapped[str] = mapped_column(String(200), nullable=False)
    client_or_organisation: Mapped[str] = mapped_column(String(180), nullable=False)
    role_performed: Mapped[str] = mapped_column(String(120), nullable=False)
    skills_demonstrated: Mapped[list] = mapped_column(JSON, default=list)
    deliverables: Mapped[list] = mapped_column(JSON, default=list)
    issued_at: Mapped[date] = mapped_column(Date, nullable=False)
    verification_hash: Mapped[str] = mapped_column(String(64), nullable=False)
