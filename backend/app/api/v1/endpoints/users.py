from datetime import datetime, timezone
import ipaddress
import re
import socket
from urllib.parse import urlparse

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user, get_optional_current_user, require_roles
from app.services.auth_providers import submit_kyc_check
from app.models.skill import ContributorSkill, Skill
from app.models.user import ClientProfile, ContributorProfile, User
from app.schemas.auth import UserOut
from app.schemas.user import (
    ContributorProfileOut,
    ContributorProfileUpdate,
    LinkPreviewRequest,
    LinkPreviewResponse,
    PortfolioItemSchema,
    ResumeParseResponse,
    ResumeTextParseRequest,
    UserUpdateRequest,
    WorkStructureRequest,
    WorkStructureResponse,
)
from app.services.resume_service import ResumeService

router = APIRouter(tags=["Users & Profiles"])


def _sanitize_avatar_url(url: str | None) -> str | None:
    if not url or not url.strip():
        return None
    clean = url.strip()
    if "googleusercontent.com" in clean.lower():
        return None
    return clean


def _serialize_contributor(
    profile: ContributorProfile,
    db: Session,
    viewer_authenticated: bool = True,
) -> ContributorProfileOut:
    """Serialize a contributor profile.

    Anonymous visitors never receive private CV text or the WhatsApp number; hiding these
    only in the UI would still leak them to anyone calling the API directly.
    """
    user = db.get(User, profile.user_id)
    skills = [
        r[0]
        for r in db.query(Skill.name)
        .join(ContributorSkill, ContributorSkill.skill_id == Skill.id)
        .filter(ContributorSkill.contributor_id == profile.id)
        .all()
    ]
    social_links = dict(profile.social_links or {})
    if not viewer_authenticated:
        social_links.pop("whatsapp", None)
    has_resume = bool(profile.resume_text)
    return ContributorProfileOut(
        id=profile.id,
        user_id=profile.user_id,
        full_name=user.full_name if user else "Contributor",
        country=user.country if user else "",
        city=user.city if user else "",
        avatar_url=_sanitize_avatar_url(user.avatar_url) if user else None,
        cover_image_url=profile.cover_image_url,
        headline=profile.headline,
        bio=profile.bio,
        primary_field=profile.primary_field,
        offered_fields=profile.offered_fields or ([profile.primary_field] if profile.primary_field else []),
        background_type=profile.background_type,
        availability=profile.availability,
        hourly_rate_usd=float(profile.hourly_rate_usd) if profile.hourly_rate_usd else None,
        completed_projects_count=profile.completed_projects_count,
        reliability_score=float(profile.reliability_score),
        skills=skills,
        qualifications=profile.qualifications or [],
        interests=profile.interests or [],
        social_links=social_links,
        portfolio_items=[PortfolioItemSchema(**item) for item in (profile.portfolio_items or [])],
        resume_filename=profile.resume_filename if viewer_authenticated else None,
        resume_text=profile.resume_text if viewer_authenticated else None,
        resume_updated_at=profile.resume_updated_at,
        has_resume=has_resume,
    )


def _sync_skills(profile: ContributorProfile, skill_names: list[str], db: Session) -> None:
    db.query(ContributorSkill).filter(ContributorSkill.contributor_id == profile.id).delete()
    for name in skill_names:
        clean = name.strip()
        if not clean:
            continue
        skill = db.query(Skill).filter(Skill.name == clean).first()
        if not skill:
            skill = Skill(name=clean)
            db.add(skill)
            db.flush()
        db.add(ContributorSkill(contributor_id=profile.id, skill_id=skill.id))


def _serialize_user_out(user: User) -> UserOut:
    cp = user.client_profile
    return UserOut(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        role=user.role_name,
        country=user.country,
        city=user.city,
        avatar_url=_sanitize_avatar_url(user.avatar_url),
        whatsapp_number=user.whatsapp_number,
        whatsapp_verified=user.whatsapp_verified,
        email_verified=user.email_verified,
        kyc_status=user.kyc_status,
        business_name=cp.business_name if cp else None,
        display_as=cp.display_as if cp else "company",
    )


@router.get("/users/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return _serialize_user_out(current_user)


@router.patch("/users/me", response_model=UserOut)
def update_me(
    payload: UserUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    data = payload.model_dump(exclude_none=True)
    if "avatar_url" in data:
        data["avatar_url"] = _sanitize_avatar_url(data["avatar_url"])
    business_name = data.pop("business_name", None)
    display_as = data.pop("display_as", None)

    for field, value in data.items():
        setattr(current_user, field, value)

    if business_name is not None or display_as is not None:
        cp = db.query(ClientProfile).filter(ClientProfile.user_id == current_user.id).first()
        if not cp and business_name:
            cp = ClientProfile(
                user_id=current_user.id,
                business_name=business_name,
                display_as=display_as or "company",
            )
            db.add(cp)
        elif cp:
            if business_name is not None:
                cp.business_name = business_name
            if display_as is not None:
                cp.display_as = display_as

    db.commit()
    db.refresh(current_user)
    return _serialize_user_out(current_user)


@router.get("/contributors", response_model=list[ContributorProfileOut])
def list_contributors(
    viewer: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    profiles = db.query(ContributorProfile).all()
    results: list[ContributorProfileOut] = []
    for p in profiles:
        if db.get(User, p.user_id):
            results.append(_serialize_contributor(p, db, viewer_authenticated=viewer is not None))
    return results


@router.get("/contributors/{contributor_id}", response_model=ContributorProfileOut)
def get_contributor(
    contributor_id: str,
    viewer: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    profile = db.get(ContributorProfile, contributor_id)
    if not profile:
        profile = (
            db.query(ContributorProfile)
            .filter(ContributorProfile.user_id == contributor_id)
            .first()
        )
    if not profile:
        user = db.get(User, contributor_id)
        # Only lazily create an empty profile for the signed-in owner (no writes on anonymous GETs).
        if user and user.role_name == "contributor" and viewer is not None and viewer.id == user.id:
            profile = ContributorProfile(user_id=user.id)
            db.add(profile)
            db.commit()
            db.refresh(profile)
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contributor not found")
    return _serialize_contributor(profile, db, viewer_authenticated=viewer is not None)


@router.patch("/contributors/profile", response_model=ContributorProfileOut)
def update_contributor_profile(
    payload: ContributorProfileUpdate,
    current_user: User = Depends(require_roles("contributor")),
    db: Session = Depends(get_db),
):
    profile = (
        db.query(ContributorProfile)
        .filter(ContributorProfile.user_id == current_user.id)
        .first()
    )
    if not profile:
        profile = ContributorProfile(user_id=current_user.id)
        db.add(profile)
        db.flush()

    data = payload.model_dump(exclude_none=True)
    if "cover_image_url" in data:
        data["cover_image_url"] = data["cover_image_url"].strip() or None
    skills = data.pop("skills", None)
    portfolio_items = data.pop("portfolio_items", None)

    for field, value in data.items():
        setattr(profile, field, value)

    if portfolio_items is not None:
        profile.portfolio_items = portfolio_items
    if "resume_text" in data or "resume_filename" in data:
        profile.resume_updated_at = datetime.now(timezone.utc)
    if skills is not None:
        _sync_skills(profile, skills, db)

    db.commit()
    db.refresh(profile)
    return _serialize_contributor(profile, db)


def _apply_parsed_resume(
    current_user: User,
    parsed: dict,
    filename: str,
    save_to_profile: bool,
    db: Session,
) -> ResumeParseResponse:
    if save_to_profile:
        profile = (
            db.query(ContributorProfile)
            .filter(ContributorProfile.user_id == current_user.id)
            .first()
        )
        if not profile:
            profile = ContributorProfile(user_id=current_user.id)
            db.add(profile)
            db.flush()
        profile.headline = parsed["headline"]
        profile.bio = parsed["bio"]
        profile.background_type = parsed["background_type"]
        profile.qualifications = parsed["qualifications"]
        profile.interests = parsed["interests"]
        profile.portfolio_items = parsed["portfolio_items"]
        profile.resume_filename = filename
        profile.resume_text = parsed["extracted_text"]
        profile.resume_updated_at = datetime.now(timezone.utc)
        if parsed["skills"]:
            existing_skills = [
                r[0]
                for r in db.query(Skill.name)
                .join(ContributorSkill, ContributorSkill.skill_id == Skill.id)
                .filter(ContributorSkill.contributor_id == profile.id)
                .all()
            ]
            seen = {s.lower() for s in existing_skills}
            merged = list(existing_skills)
            for s in parsed["skills"]:
                if s.lower() not in seen:
                    seen.add(s.lower())
                    merged.append(s)
            _sync_skills(profile, merged, db)
        db.commit()

    return ResumeParseResponse(
        headline=parsed["headline"],
        bio=parsed["bio"],
        background_type=parsed["background_type"],
        skills=parsed["skills"],
        interests=parsed["interests"],
        qualifications=parsed["qualifications"],
        portfolio_items=[PortfolioItemSchema(**p) for p in parsed["portfolio_items"]],
        extracted_text=parsed["extracted_text"],
        saved=save_to_profile,
    )


@router.post("/contributors/resume/parse", response_model=ResumeParseResponse)
async def upload_and_parse_resume(
    file: UploadFile = File(...),
    save_to_profile: bool = Form(True),
    current_user: User = Depends(require_roles("contributor")),
    db: Session = Depends(get_db),
):
    filename = (file.filename or "resume.txt").strip()
    allowed_exts = (".pdf", ".docx", ".txt", ".md")
    if not filename.lower().endswith(allowed_exts):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported CV format. Please upload a PDF, DOCX, TXT, or MD file.",
        )
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded resume is empty")
    if len(raw_bytes) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CV file exceeds the 10 MB size limit.",
        )
    text = ResumeService.extract_text(filename, raw_bytes)
    if len(text.strip()) < 15:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Could not extract readable text from this file. Try pasting your resume text or uploading a .docx/.txt/.pdf.",
        )
    parsed = ResumeService.parse_to_profile(text, full_name=current_user.full_name)
    return _apply_parsed_resume(
        current_user=current_user,
        parsed=parsed,
        filename=file.filename or "resume.txt",
        save_to_profile=save_to_profile,
        db=db,
    )


@router.post("/contributors/resume/parse-text", response_model=ResumeParseResponse)
def parse_resume_text(
    payload: ResumeTextParseRequest,
    current_user: User = Depends(require_roles("contributor")),
    db: Session = Depends(get_db),
):
    parsed = ResumeService.parse_to_profile(payload.resume_text, full_name=current_user.full_name)
    return _apply_parsed_resume(
        current_user=current_user,
        parsed=parsed,
        filename=payload.filename,
        save_to_profile=payload.save_to_profile,
        db=db,
    )


@router.post("/contributors/work/structure", response_model=WorkStructureResponse)
def structure_uploaded_work(
    payload: WorkStructureRequest,
    current_user: User = Depends(require_roles("contributor")),
):
    structured = ResumeService.structure_work_item(
        work_field=payload.work_field,
        raw_notes=payload.raw_notes,
        github_url=payload.github_url,
        live_url=payload.live_url,
    )
    return WorkStructureResponse(**structured)


def _is_safe_public_url(raw_url: str) -> bool:
    """Reject non-HTTP(S) schemes and private/loopback/link-local hosts to prevent SSRF."""
    parsed = urlparse(raw_url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        return False
    host = parsed.hostname.lower()
    if host in ("localhost", "127.0.0.1", "0.0.0.0", "::1") or host.endswith(".local"):
        return False
    try:
        for info in socket.getaddrinfo(host, None):
            ip_str = info[4][0]
            ip_obj = ipaddress.ip_address(ip_str)
            if ip_obj.is_private or ip_obj.is_loopback or ip_obj.is_link_local or ip_obj.is_reserved:
                return False
    except OSError:
        return False
    return True


@router.post("/contributors/work/preview-link", response_model=LinkPreviewResponse)
def preview_work_link(payload: LinkPreviewRequest):
    raw_url = payload.url.strip()
    if not raw_url.startswith(("http://", "https://")):
        raw_url = f"https://{raw_url}"
    if not _is_safe_public_url(raw_url):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or restricted URL")
    parsed = urlparse(raw_url)
    domain = (parsed.netloc or raw_url).replace("www.", "")
    title = domain
    description = f"Live project hosted at {domain}"
    image_url = None

    try:
        resp = httpx.get(raw_url, timeout=4.0, follow_redirects=True, headers={"User-Agent": "Proof2PayBot/1.0"})
        if resp.status_code < 400 and "text/html" in resp.headers.get("content-type", ""):
            html = resp.text[:40000]
            og_title = re.search(r'<meta[^>]+property=["\']og:title["\'][^>]+content=["\']([^"\']+)["\']', html, re.I)
            html_title = re.search(r"<title[^>]*>([^<]+)</title>", html, re.I)
            og_desc = re.search(r'<meta[^>]+(?:property=["\']og:description["\']|name=["\']description["\'])[^>]+content=["\']([^"\']+)["\']', html, re.I)
            og_img = re.search(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']', html, re.I)
            if og_title:
                title = og_title.group(1).strip()
            elif html_title:
                title = html_title.group(1).strip()
            if og_desc:
                description = og_desc.group(1).strip()[:220]
            if og_img:
                image_url = og_img.group(1).strip()
    except Exception:
        pass

    return LinkPreviewResponse(
        url=raw_url,
        domain=domain,
        title=title,
        description=description,
        image_url=image_url,
    )


@router.post("/users/me/kyc", response_model=UserOut)
def submit_my_kyc(
    country: str = Form(...),
    id_type: str = Form(...),
    id_number: str = Form(...),
    provider: str = Form(default="smile_id"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Submit Pan-African identity verification (Smile ID / Dojah)."""
    status_result = submit_kyc_check(
        user_id=current_user.id,
        country=country,
        id_type=id_type,
        id_number=id_number,
        provider=provider,
    )
    current_user.kyc_status = status_result
    current_user.kyc_provider = provider
    current_user.kyc_country = country
    current_user.kyc_id_type = id_type
    db.commit()
    db.refresh(current_user)
    return _serialize_user_out(current_user)
