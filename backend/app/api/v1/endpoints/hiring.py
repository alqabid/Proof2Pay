from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_optional_current_user
from app.models.communication import Notification
from app.models.hiring import JobApplication, JobVacancy
from app.models.user import User
from app.schemas.hiring import (
    ApplicationStatusOut,
    ApplicationStatusUpdateRequest,
    VacancyApplicationCreateRequest,
    VacancyApplicationOut,
    VacancyCreateRequest,
    VacancyOut,
)

router = APIRouter(prefix="/hiring", tags=["Hiring & Job Vacancies"])


def _serialize_vacancy(v: JobVacancy, applicant_count: int = 0) -> VacancyOut:
    return VacancyOut(
        id=v.id,
        poster_id=v.poster_id,
        poster_name=v.poster_name,
        company_name=v.company_name,
        post_as=v.post_as,
        poster_avatar_url=v.poster_avatar_url,
        title=v.title,
        category=v.category,
        employment_type=v.employment_type,
        work_mode=v.work_mode,
        location=v.location,
        salary_min=float(v.salary_min) if v.salary_min is not None else None,
        salary_max=float(v.salary_max) if v.salary_max is not None else None,
        currency=v.currency,
        pay_period=v.pay_period,
        summary=v.summary,
        requirements=v.requirements or [],
        responsibilities=v.responsibilities or [],
        application_deadline=v.application_deadline,
        status=v.status,
        applicant_count=applicant_count,
        created_at=v.created_at.isoformat() if isinstance(v.created_at, datetime) else "",
    )


def _serialize_application(a: JobApplication) -> VacancyApplicationOut:
    return VacancyApplicationOut(
        id=a.id,
        vacancy_id=a.vacancy_id,
        applicant_name=a.applicant_name,
        applicant_email=a.applicant_email,
        applicant_phone=a.applicant_phone,
        location=a.location,
        portfolio_or_cv_url=a.portfolio_or_cv_url,
        cover_note=a.cover_note,
        status=a.status,
        created_at=a.created_at.isoformat() if isinstance(a.created_at, datetime) else "",
    )


@router.get("/vacancies", response_model=list[VacancyOut])
def list_vacancies(
    employment_type: str | None = None,
    work_mode: str | None = None,
    category: str | None = None,
    db: Session = Depends(get_db),
) -> list[VacancyOut]:
    """List open job vacancies with optional employment-type, work-mode, and category filters."""
    query = db.query(JobVacancy).filter(JobVacancy.status == "open")
    if employment_type and employment_type != "All":
        query = query.filter(JobVacancy.employment_type == employment_type)
    if work_mode and work_mode != "All":
        query = query.filter(JobVacancy.work_mode == work_mode)
    if category and category != "All":
        query = query.filter(JobVacancy.category == category)

    vacancies = query.order_by(JobVacancy.created_at.desc()).all()
    if not vacancies:
        return []

    ids = [v.id for v in vacancies]
    counts: dict[str, int] = dict(
        db.query(JobApplication.vacancy_id, func.count(JobApplication.id))
        .filter(JobApplication.vacancy_id.in_(ids))
        .group_by(JobApplication.vacancy_id)
        .all()
    )
    return [_serialize_vacancy(v, counts.get(v.id, 0)) for v in vacancies]


@router.post("/vacancies", response_model=VacancyOut, status_code=status.HTTP_201_CREATED)
def create_vacancy(
    payload: VacancyCreateRequest,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
) -> VacancyOut:
    """Publish a new job vacancy on behalf of a company or individual."""
    vacancy = JobVacancy(
        poster_id=current_user.id if current_user else None,
        poster_name=payload.poster_name.strip(),
        company_name=payload.company_name.strip() if payload.company_name else None,
        post_as=payload.post_as,
        poster_avatar_url=payload.poster_avatar_url or (current_user.avatar_url if current_user else None),
        title=payload.title.strip(),
        category=payload.category,
        employment_type=payload.employment_type,
        work_mode=payload.work_mode,
        location=payload.location.strip() or "Pan-African Remote",
        salary_min=payload.salary_min,
        salary_max=payload.salary_max,
        currency=payload.currency,
        pay_period=payload.pay_period,
        summary=payload.summary.strip(),
        requirements=[r.strip() for r in payload.requirements if r.strip()],
        responsibilities=[r.strip() for r in payload.responsibilities if r.strip()],
        application_deadline=payload.application_deadline,
        status="open",
    )
    db.add(vacancy)
    db.commit()
    db.refresh(vacancy)
    return _serialize_vacancy(vacancy, 0)


@router.post(
    "/vacancies/{vacancy_id}/apply",
    response_model=VacancyApplicationOut,
    status_code=status.HTTP_201_CREATED,
)
def apply_to_vacancy(
    vacancy_id: str,
    payload: VacancyApplicationCreateRequest,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
) -> VacancyApplicationOut:
    """Submit a candidate application to an open job vacancy."""
    vacancy = db.get(JobVacancy, vacancy_id)
    if not vacancy:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job vacancy not found")

    app = JobApplication(
        vacancy_id=vacancy_id,
        applicant_id=current_user.id if current_user else None,
        applicant_name=payload.applicant_name.strip(),
        applicant_email=payload.applicant_email,
        applicant_phone=payload.applicant_phone,
        location=payload.location.strip(),
        portfolio_or_cv_url=payload.portfolio_or_cv_url,
        cover_note=payload.cover_note.strip(),
        status="pending",
    )
    db.add(app)
    db.commit()
    db.refresh(app)
    return _serialize_application(app)


@router.get("/vacancies/{vacancy_id}/applications", response_model=list[VacancyApplicationOut])
def list_vacancy_applications(
    vacancy_id: str,
    db: Session = Depends(get_db),
) -> list[VacancyApplicationOut]:
    """List all applications submitted for a given job vacancy."""
    apps = (
        db.query(JobApplication)
        .filter(JobApplication.vacancy_id == vacancy_id)
        .order_by(JobApplication.created_at.desc())
        .all()
    )
    return [_serialize_application(a) for a in apps]


@router.patch("/applications/{application_id}", response_model=ApplicationStatusOut)
def update_application_status(
    application_id: str,
    payload: ApplicationStatusUpdateRequest,
    db: Session = Depends(get_db),
) -> ApplicationStatusOut:
    """Update a candidate's application status and notify the applicant if registered."""
    app = db.get(JobApplication, application_id)
    if not app:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found")
    app.status = payload.status

    vacancy = db.get(JobVacancy, app.vacancy_id)
    if app.applicant_id and vacancy:
        org = (
            vacancy.company_name
            if vacancy.post_as == "company" and vacancy.company_name
            else vacancy.poster_name
        )
        db.add(
            Notification(
                user_id=app.applicant_id,
                title=f"Application {payload.status.title()}: {vacancy.title}",
                message=f"{org} updated your application status to {payload.status}.",
            )
        )

    db.commit()
    db.refresh(app)
    return ApplicationStatusOut(id=app.id, status=app.status)
