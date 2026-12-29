from datetime import datetime
from typing import Optional

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class Role(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "roles"

    name: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(String(255))


class User(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "users"

    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role_id: Mapped[Optional[str]] = mapped_column(ForeignKey("roles.id"), nullable=True)
    role_name: Mapped[str] = mapped_column(String(32), default="contributor", index=True)
    country: Mapped[str] = mapped_column(String(80), default="Ghana")
    city: Mapped[str] = mapped_column(String(80), default="Accra")
    avatar_url: Mapped[Optional[str]] = mapped_column(Text)
    whatsapp_number: Mapped[Optional[str]] = mapped_column(String(32), index=True)
    whatsapp_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    email_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    kyc_status: Mapped[str] = mapped_column(String(24), default="unverified")  # unverified | pending | verified
    kyc_provider: Mapped[Optional[str]] = mapped_column(String(32))  # smile_id | dojah
    kyc_country: Mapped[Optional[str]] = mapped_column(String(80))
    kyc_id_type: Mapped[Optional[str]] = mapped_column(String(64))
    plan_tier: Mapped[str] = mapped_column(String(32), default="free")
    plan_reference: Mapped[Optional[str]] = mapped_column(String(128))

    client_profile: Mapped[Optional["ClientProfile"]] = relationship(
        back_populates="user", uselist=False
    )
    contributor_profile: Mapped[Optional["ContributorProfile"]] = relationship(
        back_populates="user", uselist=False
    )


class ClientProfile(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "client_profiles"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), unique=True, nullable=False)
    business_name: Mapped[str] = mapped_column(String(180), nullable=False)
    business_type: Mapped[Optional[str]] = mapped_column(String(120))
    display_as: Mapped[str] = mapped_column(String(20), default="company")
    industry: Mapped[Optional[str]] = mapped_column(String(120))
    description: Mapped[Optional[str]] = mapped_column(Text)
    website_url: Mapped[Optional[str]] = mapped_column(String(255))

    user: Mapped["User"] = relationship(back_populates="client_profile")


class ContributorProfile(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "contributor_profiles"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), unique=True, nullable=False)
    headline: Mapped[str] = mapped_column(String(200), default="")
    bio: Mapped[str] = mapped_column(Text, default="")
    background_type: Mapped[str] = mapped_column(
        String(40), default="self_taught"
    )  # self_taught | recent_graduate | freelancer
    availability: Mapped[str] = mapped_column(String(32), default="available")
    hourly_rate_usd: Mapped[Optional[float]] = mapped_column(Numeric(10, 2))
    preferred_location: Mapped[Optional[str]] = mapped_column(String(120))
    completed_projects_count: Mapped[int] = mapped_column(Integer, default=0)
    reliability_score: Mapped[float] = mapped_column(Numeric(4, 2), default=5.0)

    # Resume / CV, Multi-Work Fields, Social Handles & Personal Builds
    primary_field: Mapped[Optional[str]] = mapped_column(String(140))
    cover_image_url: Mapped[Optional[str]] = mapped_column(Text)
    offered_fields: Mapped[list] = mapped_column(JSON, default=list)
    social_links: Mapped[dict] = mapped_column(JSON, default=dict)
    resume_filename: Mapped[Optional[str]] = mapped_column(String(255))
    resume_text: Mapped[Optional[str]] = mapped_column(Text)
    resume_updated_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    qualifications: Mapped[list] = mapped_column(JSON, default=list)
    interests: Mapped[list] = mapped_column(JSON, default=list)
    portfolio_items: Mapped[list] = mapped_column(JSON, default=list)

    user: Mapped["User"] = relationship(back_populates="contributor_profile")


class UserSession(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "user_sessions"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    refresh_token_jti: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class WhatsAppOTP(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "whatsapp_otps"

    phone: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    code: Mapped[str] = mapped_column(String(16), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked: Mapped[bool] = mapped_column(Boolean, default=False)
