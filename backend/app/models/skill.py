from typing import Optional

from sqlalchemy import ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class Category(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "categories"

    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text)


class Skill(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "skills"

    name: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    category_id: Mapped[Optional[str]] = mapped_column(ForeignKey("categories.id"))


class ContributorSkill(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "contributor_skills"

    contributor_id: Mapped[str] = mapped_column(
        ForeignKey("contributor_profiles.id"), index=True, nullable=False
    )
    skill_id: Mapped[str] = mapped_column(ForeignKey("skills.id"), index=True, nullable=False)
    proficiency_level: Mapped[str] = mapped_column(String(40), default="intermediate")
    verified_count: Mapped[int] = mapped_column(Integer, default=0)


class ContributorInterest(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "contributor_interests"

    contributor_id: Mapped[str] = mapped_column(
        ForeignKey("contributor_profiles.id"), index=True, nullable=False
    )
    topic: Mapped[str] = mapped_column(String(120), nullable=False)


class PortfolioItem(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "portfolio_items"

    contributor_id: Mapped[str] = mapped_column(
        ForeignKey("contributor_profiles.id"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(100), default="General")
    external_url: Mapped[Optional[str]] = mapped_column(String(255))


class Qualification(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "qualifications"

    contributor_id: Mapped[str] = mapped_column(
        ForeignKey("contributor_profiles.id"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    institution: Mapped[Optional[str]] = mapped_column(String(180))
    qualification_type: Mapped[str] = mapped_column(
        String(50), default="self_directed"
    )  # degree | certificate | bootcamp | self_directed
    year_completed: Mapped[Optional[int]] = mapped_column(Integer)
