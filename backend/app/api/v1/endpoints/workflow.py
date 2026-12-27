from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user, require_roles
from app.models.project import Project, ProjectApplication, ProjectEngagement, ProjectMilestone
from app.models.proof_of_work import Certificate, ProofOfWork
from app.models.user import User
from app.models.workflow import Revision, Submission
from app.schemas.workflow import (
    CertificateOut,
    MilestoneCreateRequest,
    ProofOfWorkOut,
    SubmissionCreateRequest,
    SubmissionReviewRequest,
)
from app.services.proof_of_work_service import ProofOfWorkService

router = APIRouter(tags=["Project Workflow & Proof of Work"])


def _attach_certificate(record: ProofOfWork, db: Session) -> ProofOfWorkOut:
    cert = (
        db.query(Certificate)
        .filter(Certificate.proof_of_work_id == record.id)
        .first()
    )
    out = ProofOfWorkOut.model_validate(record)
    if cert:
        out.certificate = CertificateOut.model_validate(cert)
    return out


@router.post("/projects/{project_id}/milestones", status_code=status.HTTP_201_CREATED)
def create_milestone(
    project_id: str,
    payload: MilestoneCreateRequest,
    current_user: User = Depends(require_roles("client", "admin")),
    db: Session = Depends(get_db),
):
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    if project.client_id != current_user.id and current_user.role_name != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to add milestones to this project")
    milestone = ProjectMilestone(
        project_id=project_id,
        title=payload.title,
        description=payload.description,
        due_date=payload.due_date,
        order_index=payload.order_index,
    )
    db.add(milestone)
    db.commit()
    db.refresh(milestone)
    return milestone


@router.post("/projects/{project_id}/submissions", status_code=status.HTTP_201_CREATED)
def submit_work(
    project_id: str,
    payload: SubmissionCreateRequest,
    current_user: User = Depends(require_roles("contributor")),
    db: Session = Depends(get_db),
):
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    engagement = (
        db.query(ProjectEngagement)
        .filter(ProjectEngagement.project_id == project_id)
        .first()
    )
    if engagement and engagement.contributor_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not assigned to this project")
    if not engagement:
        has_app = (
            db.query(ProjectApplication)
            .filter(
                ProjectApplication.project_id == project_id,
                ProjectApplication.contributor_id == current_user.id,
            )
            .first()
        )
        if not has_app:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Apply or be assigned before submitting work")
    submission = Submission(
        project_id=project_id,
        milestone_id=payload.milestone_id,
        contributor_id=current_user.id,
        summary=payload.summary,
        file_urls=payload.file_urls,
    )
    db.add(submission)
    project.status = "in_review"
    db.commit()
    db.refresh(submission)
    return submission


@router.post("/submissions/{submission_id}/review")
def review_submission(
    submission_id: str,
    payload: SubmissionReviewRequest,
    current_user: User = Depends(require_roles("client", "admin")),
    db: Session = Depends(get_db),
):
    submission = db.get(Submission, submission_id)
    if not submission:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Submission not found")
    project = db.get(Project, submission.project_id)
    if not project or (project.client_id != current_user.id and current_user.role_name != "admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")

    submission.status = payload.decision
    if payload.decision == "revision_requested":
        db.add(
            Revision(
                submission_id=submission.id,
                requested_by=current_user.id,
                reason=payload.feedback or "Revision requested by client",
            )
        )
        project.status = "in_progress"
        db.commit()
        return {"status": submission.status, "proof_of_work_id": None, "certificate_number": None}

    project.status = "completed"
    contributor = db.get(User, submission.contributor_id)
    db.commit()

    pow_record = None
    cert_number = None
    if contributor:
        pow_record = ProofOfWorkService.create_verified_record(
            db=db,
            project=project,
            contributor=contributor,
            client=current_user,
            role_performed="Project Contributor",
            summary=submission.summary,
            client_feedback=payload.feedback,
        )
        cert = (
            db.query(Certificate)
            .filter(Certificate.proof_of_work_id == pow_record.id)
            .first()
        )
        if cert:
            cert_number = cert.certificate_number

    return {
        "status": submission.status,
        "proof_of_work_id": pow_record.id if pow_record else None,
        "certificate_number": cert_number,
    }


@router.get("/proof-of-work", response_model=list[ProofOfWorkOut])
def list_proof_of_work(
    contributor_id: str | None = None,
    db: Session = Depends(get_db),
):
    query = db.query(ProofOfWork)
    if contributor_id:
        query = query.filter(ProofOfWork.contributor_id == contributor_id)
    records = query.order_by(ProofOfWork.completion_date.desc()).all()
    return [_attach_certificate(r, db) for r in records]


@router.get("/proof-of-work/{record_id}", response_model=ProofOfWorkOut)
def get_proof_of_work(record_id: str, db: Session = Depends(get_db)):
    record = db.get(ProofOfWork, record_id)
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Record not found")
    return _attach_certificate(record, db)


@router.get("/proof-of-work/{record_id}/certificate", response_model=CertificateOut)
def get_proof_of_work_certificate(record_id: str, db: Session = Depends(get_db)):
    cert = (
        db.query(Certificate)
        .filter(Certificate.proof_of_work_id == record_id)
        .first()
    )
    if not cert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate not found")
    return cert


@router.get("/certificates/{certificate_number}", response_model=CertificateOut)
def verify_certificate(certificate_number: str, db: Session = Depends(get_db)):
    cert = (
        db.query(Certificate)
        .filter(Certificate.certificate_number == certificate_number)
        .first()
    )
    if not cert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Certificate not found")
    return cert
