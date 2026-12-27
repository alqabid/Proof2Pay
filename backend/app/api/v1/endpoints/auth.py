import secrets
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    create_purpose_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.skill import ContributorSkill, Skill
from app.models.user import ClientProfile, ContributorProfile, User, UserSession, WhatsAppOTP
from app.services.auth_providers import (
    send_transactional_email,
    verify_google_access_token,
    verify_google_id_token,
)
from app.schemas.auth import (
    GoogleAuthRequest,
    LoginRequest,
    RefreshTokenRequest,
    RegisterRequest,
    TokenResponse,
    UserOut,
    WhatsAppSendCodeRequest,
    WhatsAppVerifyCodeRequest,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _sanitize_avatar_url(url: str | None) -> str | None:
    if not url or not url.strip():
        return None
    clean = url.strip()
    if "googleusercontent.com" in clean.lower():
        return None
    return clean


def _user_out(user: User) -> UserOut:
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
        business_name=cp.business_name if cp else None,
        display_as=cp.display_as if cp else "company",
    )


@router.post("/whatsapp/send-code")
def send_whatsapp_verification_code(
    payload: WhatsAppSendCodeRequest,
    db: Session = Depends(get_db),
):
    settings = get_settings()
    is_production = settings.app_env == "production"
    if is_production:
        # No WhatsApp delivery provider is wired up yet. Returning the code in the API
        # response would let anyone "verify" a number they do not own, so fail honestly.
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="WhatsApp verification is not available yet. You can continue without it and verify later.",
        )

    phone = payload.whatsapp_number.strip()
    code = f"{secrets.randbelow(900000) + 100000}"
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)

    entry = db.query(WhatsAppOTP).filter(WhatsAppOTP.phone == phone).first()
    if entry:
        entry.code = code
        entry.expires_at = expires_at
    else:
        db.add(WhatsAppOTP(phone=phone, code=code, expires_at=expires_at))
    db.commit()

    return {
        "sent": True,
        "channel": "whatsapp",
        "whatsapp_number": phone,
        "message": f"Verification code sent via WhatsApp to {phone}.",
        "demo_code": code,
    }


@router.post("/whatsapp/verify-code")
def verify_whatsapp_code(
    payload: WhatsAppVerifyCodeRequest,
    db: Session = Depends(get_db),
):
    phone = payload.whatsapp_number.strip()
    entry = db.query(WhatsAppOTP).filter(WhatsAppOTP.phone == phone).first()
    if not entry:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No WhatsApp verification code found for this number. Request a new code.",
        )

    exp = entry.expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)

    if datetime.now(timezone.utc) > exp:
        db.delete(entry)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="WhatsApp verification code expired.",
        )
    if payload.code.strip() != entry.code:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid WhatsApp verification code.",
        )

    db.delete(entry)
    user = db.query(User).filter(User.whatsapp_number == phone).first()
    if user:
        user.whatsapp_verified = True
    db.commit()

    return {"verified": True, "channel": "whatsapp", "whatsapp_number": phone}


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
@router.post("/signup", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    if db.query(User).filter(User.email == payload.email).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        hashed_password=hash_password(payload.password),
        role_name=payload.role,
        country=payload.country,
        city=payload.city,
        avatar_url=_sanitize_avatar_url(payload.avatar_url),
        whatsapp_number=payload.whatsapp_number.strip() if payload.whatsapp_number else None,
        whatsapp_verified=False,
    )
    db.add(user)
    db.flush()

    if payload.role == "client":
        db.add(
            ClientProfile(
                user_id=user.id,
                business_name=payload.business_name or (payload.full_name if payload.account_type == "individual" else f"{payload.full_name}'s Business"),
                business_type=payload.account_type,
                display_as=payload.display_as,
            )
        )
    else:
        fields = payload.offered_fields or ([payload.primary_field] if payload.primary_field else [])
        contrib = ContributorProfile(
            user_id=user.id,
            primary_field=fields[0] if fields else payload.primary_field,
            offered_fields=fields,
            social_links=payload.social_links or {},
            headline=" · ".join(fields[:3]) if fields else "",
        )
        db.add(contrib)
        db.flush()
        if payload.skills:
            for name in payload.skills:
                clean = name.strip()
                if not clean:
                    continue
                skill = db.query(Skill).filter(Skill.name == clean).first()
                if not skill:
                    skill = Skill(name=clean)
                    db.add(skill)
                    db.flush()
                db.add(ContributorSkill(contributor_id=contrib.id, skill_id=skill.id))

    jti = uuid.uuid4().hex
    settings = get_settings()
    db.add(
        UserSession(
            user_id=user.id,
            refresh_token_jti=jti,
            expires_at=datetime.now(timezone.utc)
            + timedelta(days=settings.refresh_token_expire_days),
        )
    )
    db.commit()
    db.refresh(user)

    access_token = create_access_token(user.id, user.role_name)
    verify_token = create_purpose_token(user.id, "email_verify", expires_minutes=60 * 24)
    background_tasks.add_task(
        send_transactional_email,
        to_email=user.email,
        subject="Verify your Proof2Pay Africa email",
        html_body=(
            f"<p>Welcome to Proof2Pay Africa, {user.full_name}!</p>"
            f"<p><a href=\"https://proof2pay.vercel.app/verify-email?token={verify_token}\">"
            "Click here to verify your email address</a></p>"
        ),
    )

    return TokenResponse(
        access_token=access_token,
        refresh_token=create_refresh_token(user.id, user.role_name),
        user=_user_out(user),
    )


@router.post("/google", response_model=TokenResponse)
def google_auth(payload: GoogleAuthRequest, db: Session = Depends(get_db)):
    settings = get_settings()
    email = str(payload.email).lower() if payload.email else ""
    full_name = payload.full_name or ""
    avatar_url = _sanitize_avatar_url(payload.avatar_url)

    if payload.id_token:
        try:
            identity = verify_google_id_token(payload.id_token)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc
        email = identity.email
        full_name = identity.full_name
    elif payload.access_token:
        try:
            identity = verify_google_access_token(payload.access_token)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc
        email = identity.email
        full_name = identity.full_name
    elif settings.app_env == "production":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Verified Google token is required in production",
        )

    if not email:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Google email or id_token is required")

    user = db.query(User).filter(User.email == email).first()
    if user and user.avatar_url and "googleusercontent.com" in user.avatar_url.lower():
        user.avatar_url = None
        db.commit()
        db.refresh(user)
    if not user:
        if not payload.create_if_missing:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No Proof2Pay account found for this Google email yet.",
            )
        resolved_name = full_name or email.split("@")[0]
        user = User(
            full_name=resolved_name,
            email=email,
            hashed_password=hash_password(uuid.uuid4().hex),
            role_name=payload.role,
            avatar_url=avatar_url,
            email_verified=True,
        )
        db.add(user)
        db.flush()
        if payload.role == "client":
            db.add(ClientProfile(user_id=user.id, business_name=f"{resolved_name}'s Business"))
        else:
            db.add(ContributorProfile(user_id=user.id))
        db.commit()
        db.refresh(user)

    return TokenResponse(
        access_token=create_access_token(user.id, user.role_name),
        refresh_token=create_refresh_token(user.id, user.role_name),
        user=_user_out(user),
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    return TokenResponse(
        access_token=create_access_token(user.id, user.role_name),
        refresh_token=create_refresh_token(user.id, user.role_name),
        user=_user_out(user),
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh_token(payload: RefreshTokenRequest, db: Session = Depends(get_db)):
    try:
        claims = decode_token(payload.refresh_token)
        if claims.get("type") != "refresh":
            raise ValueError("Not a refresh token")
        user_id = claims.get("sub")
    except ValueError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")

    user = db.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    return TokenResponse(
        access_token=create_access_token(user.id, user.role_name),
        refresh_token=create_refresh_token(user.id, user.role_name),
        user=_user_out(user),
    )


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)


class VerifyEmailRequest(BaseModel):
    token: str


@router.post("/forgot-password")
def forgot_password(
    payload: ForgotPasswordRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    settings = get_settings()
    user = db.query(User).filter(User.email == payload.email).first()
    reset_token = create_purpose_token(user.id, "password_reset", expires_minutes=30) if user else None
    email_dispatched = bool(user and reset_token and settings.resend_api_key)
    if user and reset_token:
        background_tasks.add_task(
            send_transactional_email,
            to_email=user.email,
            subject="Reset your Proof2Pay Africa password",
            html_body=(
                f"<p>Hello {user.full_name},</p>"
                f"<p><a href=\"https://proof2pay.vercel.app/reset-password?token={reset_token}\">"
                "Click here to reset your password</a></p>"
            ),
        )
    expose_dev_token = settings.app_env != "production" and not email_dispatched
    return {
        "message": f"If an account exists for {payload.email}, a password reset link has been sent.",
        "email_dispatched": email_dispatched,
        "reset_token": reset_token if expose_dev_token else None,
    }


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    try:
        claims = decode_token(payload.token)
        if claims.get("type") != "password_reset":
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset token")
        user_id = claims.get("sub")
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset token")

    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    user.hashed_password = hash_password(payload.new_password)
    db.commit()
    return {"message": "Your password has been updated. You can now sign in."}


@router.post("/verify-email")
def verify_email(payload: VerifyEmailRequest, db: Session = Depends(get_db)):
    try:
        claims = decode_token(payload.token)
        if claims.get("type") != "email_verify":
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid verification token")
        user_id = claims.get("sub")
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid verification token")

    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    user.email_verified = True
    db.commit()
    return {"verified": True}


@router.post("/resend-verification")
def resend_verification(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    sent = False
    if user and not user.email_verified:
        token = create_purpose_token(user.id, "email_verify", expires_minutes=60 * 24)
        sent = send_transactional_email(
            to_email=user.email,
            subject="Verify your Proof2Pay Africa email",
            html_body=(
                f"<p>Hello {user.full_name},</p>"
                f"<p><a href=\"https://proof2pay.vercel.app/verify-email?token={token}\">"
                "Click here to verify your email address</a></p>"
            ),
        )
    return {
        "message": f"If an unverified account exists for {payload.email}, a verification link has been sent.",
        "email_dispatched": sent,
    }
