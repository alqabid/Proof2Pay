from typing import Optional

from sqlalchemy import JSON, ForeignKey, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class JobVacancy(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "job_vacancies"

    poster_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id"), index=True, nullable=True)
    poster_name: Mapped[str] = mapped_column(String(150), nullable=False)
    company_name: Mapped[Optional[str]] = mapped_column(String(180))
    post_as: Mapped[str] = mapped_column(String(20), default="company")  # company | personal
    poster_avatar_url: Mapped[Optional[str]] = mapped_column(Text)

    title: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(120), default="Technology & Software")
    employment_type: Mapped[str] = mapped_column(String(40), default="Full-time", index=True)
    work_mode: Mapped[str] = mapped_column(String(40), default="Remote", index=True)
    location: Mapped[str] = mapped_column(String(160), default="Pan-African Remote")

    salary_min: Mapped[Optional[float]] = mapped_column(Numeric(12, 2))
    salary_max: Mapped[Optional[float]] = mapped_column(Numeric(12, 2))
    currency: Mapped[str] = mapped_column(String(10), default="USD")
    pay_period: Mapped[str] = mapped_column(String(20), default="month")  # month | year | project

    summary: Mapped[str] = mapped_column(Text, nullable=False)
    requirements: Mapped[list] = mapped_column(JSON, default=list)
    responsibilities: Mapped[list] = mapped_column(JSON, default=list)
    application_deadline: Mapped[Optional[str]] = mapped_column(String(40))
    status: Mapped[str] = mapped_column(String(24), default="open", index=True)


class JobApplication(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "job_applications"

    vacancy_id: Mapped[str] = mapped_column(ForeignKey("job_vacancies.id"), index=True, nullable=False)
    applicant_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id"), index=True, nullable=True)
    applicant_name: Mapped[str] = mapped_column(String(150), nullable=False)
    applicant_email: Mapped[str] = mapped_column(String(255), nullable=False)
    applicant_phone: Mapped[Optional[str]] = mapped_column(String(40))
    location: Mapped[str] = mapped_column(String(140), default="")
    portfolio_or_cv_url: Mapped[Optional[str]] = mapped_column(String(500))
    cover_note: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="pending")  # pending | shortlisted | hired | declined
