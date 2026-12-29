from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.permissions import get_current_user, get_optional_current_user
from app.models.ai import AIRequest
from app.models.project import Project
from app.models.user import User
from app.schemas.ai import (
    AIAnalysisOut,
    AIChatRequestIn,
    AIChatResponseOut,
    BusinessRequestIn,
    ClarificationIn,
    GeneratedProjectOut,
    MatchContributorsRequest,
)
from app.schemas.user import ContributorProfileOut
from app.services.ai_client_service import AIClientService
from app.services.matching_service import ContributorMatchingService

router = APIRouter(prefix="/ai", tags=["AI Business Intelligence"])


@router.get("/health")
def ai_health():
    settings = get_settings()
    active = (
        "gemini"
        if settings.gemini_api_key
        else "openai"
        if settings.openai_api_key
        else "groq"
        if settings.groq_api_key
        else "smart_engine"
    )
    return {
        "active_provider": active,
        "gemini_configured": bool(settings.gemini_api_key),
        "gemini_model": settings.gemini_model,
        "gemini_last_working_model": AIClientService._last_gemini_model,
        "gemini_last_error": AIClientService._last_gemini_error,
        "openai_configured": bool(settings.openai_api_key),
        "groq_configured": bool(settings.groq_api_key),
    }


@router.post("/analyze-business-request", response_model=AIAnalysisOut)
async def analyze_business_request(
    payload: BusinessRequestIn,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    result = await AIClientService.analyze_and_generate_project(
        payload=payload, db=db, user_id=current_user.id if current_user else None
    )
    return AIAnalysisOut(**result.model_dump())


@router.post("/recommend-services", response_model=AIAnalysisOut)
async def recommend_services(
    payload: BusinessRequestIn,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    result = await AIClientService.analyze_and_generate_project(
        payload=payload, db=db, user_id=current_user.id if current_user else None
    )
    return AIAnalysisOut(**result.model_dump())


@router.post("/chat", response_model=AIChatResponseOut)
async def chat_with_ai_consultant(
    payload: AIChatRequestIn,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    return await AIClientService.chat_with_consultant(
        payload=payload,
        db=db,
        user_id=current_user.id if current_user else None,
    )


@router.post("/generate-project", response_model=GeneratedProjectOut)
async def generate_project(
    payload: BusinessRequestIn,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    return await AIClientService.analyze_and_generate_project(
        payload=payload, db=db, user_id=current_user.id if current_user else None
    )


@router.post("/clarify-request", response_model=GeneratedProjectOut)
async def clarify_request(
    payload: ClarificationIn,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    original = db.get(AIRequest, payload.analysis_id)
    if not original:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis ID not found")

    combined_text = (
        f"{original.raw_input}\nClarifications: "
        + "; ".join(f"{k}: {v}" for k, v in payload.answers.items() if v.strip())
    )
    enriched = await AIClientService.analyze_and_generate_project(
        payload=BusinessRequestIn(description=combined_text, country=payload.country),
        db=db,
        user_id=current_user.id if current_user else None,
    )
    enriched.project_ready = True
    enriched.missing_information = []
    enriched.clarification_questions = []
    return enriched


@router.post("/match-contributors", response_model=list[ContributorProfileOut])
def match_contributors(
    payload: MatchContributorsRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = db.get(Project, payload.project_id)
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return ContributorMatchingService.match_for_project(
        db=db, project=project, limit=payload.limit
    )
