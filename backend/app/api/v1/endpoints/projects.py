from collections import defaultdict

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.permissions import get_current_user, require_roles
from app.models.communication import Conversation, Message
from app.models.payment import Payment
from app.models.project import (
    Project,
    ProjectApplication,
    ProjectDeliverable,
    ProjectEngagement,
    ProjectMilestone,
)
from app.models.user import User
from app.models.workflow import Submission
from app.schemas.project import (
    ApplicationCreateRequest,
    ApplicationDecisionRequest,
    ApplicationOut,
    ProjectCreateRequest,
    ProjectOut,
    ProjectUpdateRequest,
)

router = APIRouter(tags=["Projects & Applications"])


def _serialize_project(project: Project, db: Session, client_business_override: str | None = None) -> ProjectOut:
    client = db.get(User, project.client_id)
    deliverables = [
        d.title
        for d in db.query(ProjectDeliverable).filter(ProjectDeliverable.project_id == project.id).all()
    ]
    applicant_count = (
        db.query(ProjectApplication).filter(ProjectApplication.project_id == project.id).count()
    )
    cp = client.client_profile if client else None
    resolved_business = (
        client_business_override
        or (cp.business_name if cp and cp.display_as == "company" else None)
        or (client.full_name if client else "Business Owner")
    )
    return ProjectOut(
        id=project.id,
        client_id=project.client_id,
        client_name=client.full_name if client else "Business Owner",
        client_business=resolved_business,
        client_avatar_url=client.avatar_url if client else None,
        title=project.title,
        overview=project.overview,
        business_context=project.business_context,
        problem_statement=project.problem_statement,
        category=project.category,
        recommended_services=project.recommended_services or [],
        required_skills=project.required_skills or [],
        deliverables=deliverables,
        country=project.country,
        currency=project.currency,
        budget_min=float(project.budget_min) if project.budget_min is not None else None,
        budget_max=float(project.budget_max) if project.budget_max is not None else None,
        duration_weeks=project.duration_weeks,
        status=project.status,
        ai_generated=project.ai_generated,
        client_approved=project.client_approved,
        applicant_count=applicant_count,
        created_at=project.created_at.isoformat() if project.created_at else None,
    )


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
    return _serialize_project(project, db, client_business_override=payload.client_business)


@router.post("/projects/batch", response_model=list[ProjectOut], status_code=status.HTTP_201_CREATED)
def create_projects_batch(
    payloads: list[ProjectCreateRequest],
    publish: bool = True,
    current_user: User = Depends(require_roles("client", "admin")),
    db: Session = Depends(get_db),
):
    """Atomically create and optionally publish split specialist projects from a single business pitch."""
    if not payloads or len(payloads) > 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide between 1 and 6 projects in a batch.",
        )

    created: list[Project] = []
    for item in payloads:
        project = Project(
            client_id=current_user.id,
            title=item.title,
            overview=item.overview,
            business_context=item.business_context,
            problem_statement=item.problem_statement,
            category=item.category,
            recommended_services=item.recommended_services,
            required_skills=item.required_skills,
            country=item.country,
            currency=item.currency,
            budget_min=item.budget_min,
            budget_max=item.budget_max,
            duration_weeks=item.duration_weeks,
            status="open" if publish else "draft",
            ai_generated=item.ai_generated,
            client_approved=publish,
        )
        db.add(project)
        db.flush()
        for deliverable_title in item.deliverables:
            db.add(ProjectDeliverable(project_id=project.id, title=deliverable_title))
        created.append(project)

    db.commit()
    for p in created:
        db.refresh(p)
    return _serialize_projects_batch(created, db)


def _serialize_projects_batch(projects: list[Project], db: Session) -> list[ProjectOut]:
    """Batch-load related users, deliverables, and applicant counts in 3 queries (eliminates N+1)."""
    if not projects:
        return []
    project_ids = [p.id for p in projects]
    client_ids = list({p.client_id for p in projects})

    clients = (
        db.query(User)
        .options(joinedload(User.client_profile))
        .filter(User.id.in_(client_ids))
        .all()
    )
    client_map = {u.id: u for u in clients}

    deliverables_map: dict[str, list[str]] = defaultdict(list)
    for proj_id, title in (
        db.query(ProjectDeliverable.project_id, ProjectDeliverable.title)
        .filter(ProjectDeliverable.project_id.in_(project_ids))
        .all()
    ):
        deliverables_map[proj_id].append(title)

    counts_map: dict[str, int] = dict(
        db.query(ProjectApplication.project_id, func.count(ProjectApplication.id))
        .filter(ProjectApplication.project_id.in_(project_ids))
        .group_by(ProjectApplication.project_id)
        .all()
    )

    out: list[ProjectOut] = []
    for project in projects:
        client = client_map.get(project.client_id)
        cp = client.client_profile if client else None
        resolved_business = (
            (cp.business_name if cp and cp.display_as == "company" else None)
            or (client.full_name if client else "Business Owner")
        )
        out.append(
            ProjectOut(
                id=project.id,
                client_id=project.client_id,
                client_name=client.full_name if client else "Business Owner",
                client_business=resolved_business,
                client_avatar_url=client.avatar_url if client else None,
                title=project.title,
                overview=project.overview,
                business_context=project.business_context,
                problem_statement=project.problem_statement,
                category=project.category,
                recommended_services=project.recommended_services or [],
                required_skills=project.required_skills or [],
                deliverables=deliverables_map.get(project.id, []),
                country=project.country,
                currency=project.currency,
                budget_min=float(project.budget_min) if project.budget_min is not None else None,
                budget_max=float(project.budget_max) if project.budget_max is not None else None,
                duration_weeks=project.duration_weeks,
                status=project.status,
                ai_generated=project.ai_generated,
                client_approved=project.client_approved,
                applicant_count=counts_map.get(project.id, 0),
                created_at=project.created_at.isoformat() if project.created_at else None,
            )
        )
    return out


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
    projects = query.order_by(Project.created_at.desc()).all()
    return _serialize_projects_batch(projects, db)


@router.get("/projects/{project_id}", response_model=ProjectOut)
def get_project(project_id: str, db: Session = Depends(get_db)):
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return _serialize_project(project, db)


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
    return _serialize_project(project, db)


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
    return _serialize_project(project, db)


@router.delete("/projects/{project_id}", status_code=status.HTTP_200_OK)
def delete_project(
    project_id: str,
    current_user: User = Depends(require_roles("client", "admin")),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Delete a project posted by the current client (including its deliverables and applications)."""
    project = db.get(Project, project_id)
    if not project or (project.client_id != current_user.id and current_user.role_name != "admin"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    db.query(ProjectDeliverable).filter(ProjectDeliverable.project_id == project_id).delete()
    db.query(ProjectMilestone).filter(ProjectMilestone.project_id == project_id).delete()
    db.query(ProjectApplication).filter(ProjectApplication.project_id == project_id).delete()
    db.query(ProjectEngagement).filter(ProjectEngagement.project_id == project_id).delete()
    db.delete(project)
    db.commit()
    return {"deleted": project_id}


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
    db.flush()

    conv = db.query(Conversation).filter(Conversation.project_id == project_id).first()
    if not conv:
        conv = Conversation(project_id=project_id)
        db.add(conv)
        db.flush()
    db.add(
        Message(
            conversation_id=conv.id,
            sender_id=current_user.id,
            content=f"Applied with proposal ({payload.currency} {payload.proposed_budget}, {payload.estimated_weeks} wks): {payload.cover_note}",
            message_type="offer",
            action_label="New Project Proposal",
        )
    )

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


@router.get("/projects/{project_id}/workspace")
def get_project_workspace(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return the consolidated project workspace (milestones, submissions, and payments)."""
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    is_authorized = current_user.role_name == "admin" or project.client_id == current_user.id
    if not is_authorized:
        engagement = (
            db.query(ProjectEngagement)
            .filter(
                ProjectEngagement.project_id == project_id,
                (ProjectEngagement.client_id == current_user.id)
                | (ProjectEngagement.contributor_id == current_user.id),
            )
            .first()
        )
        has_app = (
            db.query(ProjectApplication)
            .filter(
                ProjectApplication.project_id == project_id,
                ProjectApplication.contributor_id == current_user.id,
            )
            .first()
        )
        is_authorized = bool(engagement or has_app)
    if not is_authorized:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to view this workspace")

    milestones = (
        db.query(ProjectMilestone)
        .filter(ProjectMilestone.project_id == project_id)
        .order_by(ProjectMilestone.order_index.asc())
        .all()
    )
    submissions = (
        db.query(Submission)
        .filter(Submission.project_id == project_id)
        .order_by(Submission.created_at.desc())
        .all()
    )
    payments = (
        db.query(Payment)
        .filter(Payment.project_id == project_id)
        .order_by(Payment.created_at.desc())
        .all()
    )

    return {
        "project": _serialize_project(project, db),
        "milestones": [
            {
                "id": m.id,
                "title": m.title,
                "description": m.description,
                "due_date": m.due_date.isoformat() if m.due_date else None,
                "status": m.status,
                "order_index": m.order_index,
            }
            for m in milestones
        ],
        "submissions": [
            {
                "id": s.id,
                "milestone_id": s.milestone_id,
                "contributor_id": s.contributor_id,
                "summary": s.summary,
                "file_urls": s.file_urls or [],
                "status": s.status,
                "created_at": s.created_at.isoformat() if s.created_at else None,
            }
            for s in submissions
        ],
        "payments": [
            {
                "id": p.id,
                "amount": float(p.amount),
                "currency": p.currency,
                "provider": p.provider,
                "status": p.status,
                "reference": p.provider_reference,
            }
            for p in payments
        ],
    }
