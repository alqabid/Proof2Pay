from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user, require_roles
from app.models.project import Project, ProjectApplication, ProjectDeliverable, ProjectEngagement
from app.models.user import User
from app.schemas.project import (
    ApplicationCreateRequest,
    ApplicationDecisionRequest,
    ApplicationOut,
    ProjectCreateRequest,
    ProjectOut,
    ProjectUpdateRequest,
)

router = APIRouter(tags=["Projects & Applications"])


@router.post("/projects", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreateRequest,
    current_user: User = Depends(require_roles("client", "admin")),
    db: Session = Depends(get_db),
):
    project = Project(
        client_id=current_user.id,
        title=payload.title,
        overview=payload.overview,
        business_context=payload.business_context,
        problem_statement=payload.problem_statement,
        category=payload.category,
        recommended_services=payload.recommended_services,
        required_skills=payload.required_skills,
        country=payload.country,
        currency=payload.currency,
        budget_min=payload.budget_min,
        budget_max=payload.budget_max,
        duration_weeks=payload.duration_weeks,
        status="draft",
        ai_generated=payload.ai_generated,
        client_approved=False,
    )
    db.add(project)
    db.flush()

    for deliverable_title in payload.deliverables:
        db.add(ProjectDeliverable(project_id=project.id, title=deliverable_title))

    db.commit()
    db.refresh(project)
    return project


@router.get("/projects", response_model=list[ProjectOut])
def list_projects(
    category: str | None = None,
    status_filter: str | None = None,
    client_id: str | None = None,
    db: Session = Depends(get_db),
):
    query = db.query(Project)
    if category:
        query = query.filter(Project.category == category)
    if status_filter:
        query = query.filter(Project.status == status_filter)
    if client_id:
        query = query.filter(Project.client_id == client_id)
    return query.order_by(Project.created_at.desc()).all()


@router.get("/projects/{project_id}", response_model=ProjectOut)
def get_project(project_id: str, db: Session = Depends(get_db)):
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return project


@router.patch("/projects/{project_id}", response_model=ProjectOut)
def update_project(
    project_id: str,
    payload: ProjectUpdateRequest,
    current_user: User = Depends(require_roles("client", "admin")),
    db: Session = Depends(get_db),
):
    project = db.get(Project, project_id)
    if not project or (project.client_id != current_user.id and current_user.role_name != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(project, field, value)
    db.commit()
    db.refresh(project)
    return project


@router.post("/projects/{project_id}/publish", response_model=ProjectOut)
def publish_project(
    project_id: str,
    current_user: User = Depends(require_roles("client", "admin")),
    db: Session = Depends(get_db),
):
    """Explicit client approval gate before a project becomes open in the marketplace."""
    project = db.get(Project, project_id)
    if not project or (project.client_id != current_user.id and current_user.role_name != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    project.client_approved = True
    project.status = "open"
    db.commit()
    db.refresh(project)
    return project


@router.post(
    "/projects/{project_id}/apply",
    response_model=ApplicationOut,
    status_code=status.HTTP_201_CREATED,
)
def apply_to_project(
    project_id: str,
    payload: ApplicationCreateRequest,
    current_user: User = Depends(require_roles("contributor")),
    db: Session = Depends(get_db),
):
    project = db.get(Project, project_id)
    if not project or project.status != "open":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Project is not open for applications",
        )
    application = ProjectApplication(
        project_id=project_id,
        contributor_id=current_user.id,
        cover_note=payload.cover_note,
        proposed_budget=payload.proposed_budget,
        currency=payload.currency,
        estimated_weeks=payload.estimated_weeks,
    )
    db.add(application)
    db.commit()
    db.refresh(application)
    return application


@router.get("/applications", response_model=list[ApplicationOut])
def list_applications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role_name == "contributor":
        return (
            db.query(ProjectApplication)
            .filter(ProjectApplication.contributor_id == current_user.id)
            .all()
        )
    return (
        db.query(ProjectApplication)
        .join(Project, Project.id == ProjectApplication.project_id)
        .filter(Project.client_id == current_user.id)
        .all()
    )


@router.patch("/applications/{application_id}", response_model=ApplicationOut)
def decide_application(
    application_id: str,
    payload: ApplicationDecisionRequest,
    current_user: User = Depends(require_roles("client", "admin")),
    db: Session = Depends(get_db),
):
    application = db.get(ProjectApplication, application_id)
    if not application:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found")

    project = db.get(Project, application.project_id)
    if not project or (project.client_id != current_user.id and current_user.role_name != "admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")

    application.status = payload.status
    if payload.status == "accepted":
        project.status = "in_progress"
        db.add(
            ProjectEngagement(
                project_id=project.id,
                client_id=project.client_id,
                contributor_id=application.contributor_id,
                agreed_budget=application.proposed_budget,
                currency=application.currency,
            )
        )
    db.commit()
    db.refresh(application)
    return application
