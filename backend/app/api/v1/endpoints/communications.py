from datetime import datetime
from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user
from app.models.communication import Conversation, Message, Notification, Review
from app.models.hiring import JobApplication, JobVacancy
from app.models.project import Project
from app.models.user import User

router = APIRouter(tags=["Communications, Notifications & Reviews"])


class MessageCreateRequest(BaseModel):
    content: str = Field(min_length=1, max_length=4000)
    message_type: str = "text"
    action_label: str | None = None


class ReviewCreateRequest(BaseModel):
    contributor_name: str = Field(min_length=2, max_length=150)
    project_title: str = Field(min_length=2, max_length=200)
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=3, max_length=2000)


@router.get("/conversations")
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return project and hiring conversations and messages for the current user."""
    convs = db.query(Conversation).order_by(Conversation.created_at.desc()).all()
    results = []
    for conv in convs:
        project = db.get(Project, conv.project_id) if conv.project_id else None
        vacancy = db.get(JobVacancy, conv.vacancy_id) if conv.vacancy_id else None
        if not project and not vacancy:
            continue

        msgs = (
            db.query(Message)
            .filter(Message.conversation_id == conv.id)
            .order_by(Message.created_at.asc())
            .all()
        )
        participant_ids = {m.sender_id for m in msgs}

        if project:
            if project.client_id != current_user.id and current_user.id not in participant_ids:
                continue
            owner_id = project.client_id
            thread_title = project.title
            default_biz = "Project Team"
        else:
            assert vacancy is not None
            is_applicant = (
                db.query(JobApplication)
                .filter(
                    JobApplication.vacancy_id == vacancy.id,
                    JobApplication.applicant_id == current_user.id,
                )
                .first()
                is not None
            )
            if vacancy.poster_id != current_user.id and not is_applicant and current_user.id not in participant_ids:
                continue
            owner_id = vacancy.poster_id
            thread_title = f"Hiring: {vacancy.title}"
            default_biz = vacancy.company_name or vacancy.poster_name

        owner_user = db.get(User, owner_id) if owner_id else None
        other_sender_id = next((sid for sid in participant_ids if sid != current_user.id), None)
        other_user = db.get(User, other_sender_id) if other_sender_id else owner_user

        serialized_msgs = []
        for m in msgs:
            sender = db.get(User, m.sender_id)
            serialized_msgs.append(
                {
                    "id": m.id,
                    "sender_id": m.sender_id,
                    "sender_role": "me" if m.sender_id == current_user.id else "them",
                    "sender_name": "You" if m.sender_id == current_user.id else (sender.full_name if sender else "Member"),
                    "text": m.content,
                    "message_type": m.message_type or "text",
                    "action_label": m.action_label,
                    "time": m.created_at.strftime("%b %d, %I:%M %p") if isinstance(m.created_at, datetime) else "Just now",
                }
            )

        results.append(
            {
                "id": conv.id,
                "project_id": project.id if project else vacancy.id,
                "thread_kind": "project" if project else "hiring",
                "project_title": thread_title,
                "counterparty_name": other_user.full_name if other_user and other_user.id != current_user.id else default_biz,
                "counterparty_role": "Client" if (other_user and other_user.id == owner_id) else "Contributor",
                "counterparty_avatar": other_user.avatar_url if other_user else (vacancy.poster_avatar_url if vacancy else None),
                "location": f"{other_user.city}, {other_user.country}" if other_user else (vacancy.location if vacancy else "Africa"),
                "unread": 0,
                "messages": serialized_msgs,
            }
        )
    return results


def _is_conversation_authorized(db: Session, conv: Conversation, current_user: User) -> bool:
    """Verify that the user is an owner, applicant, engagement party, or prior participant."""
    if getattr(current_user, "role_name", None) == "admin":
        return True

    from app.models.hiring import JobApplication, JobVacancy
    from app.models.project import Project, ProjectApplication, ProjectEngagement

    project_id = getattr(conv, "project_id", None)
    if project_id:
        project = db.get(Project, project_id)
        if project and project.client_id == current_user.id:
            return True
        if db.scalar(
            select(ProjectEngagement.id).where(
                ProjectEngagement.project_id == project_id,
                (ProjectEngagement.client_id == current_user.id)
                | (ProjectEngagement.contributor_id == current_user.id),
            )
        ):
            return True
        if db.scalar(
            select(ProjectApplication.id).where(
                ProjectApplication.project_id == project_id,
                ProjectApplication.contributor_id == current_user.id,
            )
        ):
            return True

    vacancy_id = getattr(conv, "vacancy_id", None)
    if vacancy_id:
        vacancy = db.get(JobVacancy, vacancy_id)
        if vacancy and vacancy.poster_id == current_user.id:
            return True
        if db.scalar(
            select(JobApplication.id).where(
                JobApplication.vacancy_id == vacancy_id,
                JobApplication.applicant_id == current_user.id,
            )
        ):
            return True

    if db.scalar(
        select(Message.id).where(
            Message.conversation_id == conv.id,
            Message.sender_id == current_user.id,
        )
    ):
        return True

    return False


@router.post("/conversations/{conversation_id}/messages", status_code=status.HTTP_201_CREATED)
def send_message(
    conversation_id: str,
    payload: MessageCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = db.get(Conversation, conversation_id)
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    if not _is_conversation_authorized(db, conv, current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized in this conversation")

    msg = Message(
        conversation_id=conversation_id,
        sender_id=current_user.id,
        content=payload.content.strip(),
        message_type=payload.message_type,
        action_label=payload.action_label,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return {
        "id": msg.id,
        "sender_id": msg.sender_id,
        "sender_role": "me",
        "sender_name": current_user.full_name,
        "text": msg.content,
        "message_type": msg.message_type or "text",
        "action_label": msg.action_label,
        "time": msg.created_at.strftime("%I:%M %p") if isinstance(msg.created_at, datetime) else "Just now",
    }


@router.get("/notifications")
def list_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .all()
    )
    return [
        {
            "id": n.id,
            "title": n.title,
            "message": n.message,
            "read": n.is_read,
            "created_at": n.created_at.isoformat() if isinstance(n.created_at, datetime) else "",
        }
        for n in items
    ]


@router.post("/notifications/read-all")
def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(Notification).filter(
        Notification.user_id == current_user.id,
        Notification.is_read.is_(False),
    ).update({"is_read": True})
    db.commit()
    return {"status": "ok"}


@router.post("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notif = db.get(Notification, notification_id)
    if not notif or notif.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")
    notif.is_read = True
    db.commit()
    return {"status": "ok"}


@router.get("/reviews")
def list_reviews(db: Session = Depends(get_db)):
    items = db.query(Review).order_by(Review.created_at.desc()).all()
    return [
        {
            "id": r.id,
            "contributor_name": r.contributor_name,
            "project_title": r.project_title,
            "rating": r.rating,
            "comment": r.comment,
            "date": r.created_at.strftime("%b %Y") if isinstance(r.created_at, datetime) else "Recent",
        }
        for r in items
    ]


@router.post("/reviews", status_code=status.HTTP_201_CREATED)
def create_review(
    payload: ReviewCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    review = Review(
        reviewer_id=current_user.id,
        contributor_name=payload.contributor_name.strip(),
        project_title=payload.project_title.strip(),
        rating=payload.rating,
        comment=payload.comment.strip(),
    )
    db.add(review)
    db.commit()
    db.refresh(review)
    return {
        "id": review.id,
        "contributor_name": review.contributor_name,
        "project_title": review.project_title,
        "rating": review.rating,
        "comment": review.comment,
        "date": review.created_at.strftime("%b %Y") if isinstance(review.created_at, datetime) else "Recent",
    }
