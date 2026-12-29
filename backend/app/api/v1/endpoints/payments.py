import uuid

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.permissions import get_current_user, require_roles
from app.models.admin import AuditLog
from app.models.payment import Payment
from app.models.project import Project, ProjectEngagement
from app.models.user import User
from app.schemas.workflow import (
    PaymentInitializeRequest,
    PaymentOut,
    PaymentVerifyOut,
    PlanCheckoutOut,
    PlanCheckoutRequest,
)
from app.services.proof_of_work_service import PaymentService

PLAN_CATALOG: dict[str, tuple[str, float]] = {
    "job_boost": ("Featured Job / Vacancy Boost (7 days)", 5.0),
    "business_pro": ("Business Pro Monthly Plan", 29.0),
    "cohort_pack": ("Institutional Cohort Certificate Pack", 49.0),
}

router = APIRouter(prefix="/payments", tags=["Payments"])


def _paystack_mode(secret_key: str) -> str:
    if not secret_key:
        return "unconfigured"
    if secret_key.startswith("sk_live_"):
        return "live"
    if secret_key.startswith("sk_test_"):
        return "test"
    return "custom"


@router.get("/health")
def payments_health():
    settings = get_settings()
    return {
        "paystack_configured": bool(settings.paystack_secret_key),
        "paystack_mode": _paystack_mode(settings.paystack_secret_key),
        "default_currency": settings.paystack_default_currency,
    }


@router.get("/my-plan")
def get_my_plan(current_user: User = Depends(get_current_user)):
    settings = get_settings()
    return {
        "plan_tier": current_user.plan_tier or "free",
        "plan_reference": current_user.plan_reference,
        "paystack_configured": bool(settings.paystack_secret_key),
        "paystack_mode": _paystack_mode(settings.paystack_secret_key),
        "default_currency": settings.paystack_default_currency,
    }


@router.get("/verify/{reference}", response_model=PaymentVerifyOut)
def verify_payment_reference(
    reference: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    result = PaymentService.verify_paystack_reference(db, reference, current_user)
    return PaymentVerifyOut(**result)


@router.get("", response_model=list[PaymentOut])
def list_payments(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Payment)
    if current_user.role_name != "admin":
        query = query.filter(
            (Payment.payer_id == current_user.id) | (Payment.payee_id == current_user.id)
        )
    rows = query.order_by(Payment.created_at.desc()).all()
    out: list[PaymentOut] = []
    for p in rows:
        proj = db.get(Project, p.project_id)
        cp_user = db.get(User, p.payee_id) if p.payee_id else db.get(User, p.payer_id)
        out.append(
            PaymentOut(
                id=p.id,
                project_id=p.project_id,
                project_title=proj.title if proj else "Project Escrow",
                counterparty=cp_user.full_name if cp_user else "Proof2Pay User",
                provider=p.provider,
                amount=float(p.amount),
                currency=p.currency,
                status=p.status,
                escrow_status=p.escrow_status,
                payout_channel=p.payout_channel,
                checkout_url=p.checkout_url,
                provider_reference=p.provider_reference,
                created_at=p.created_at,
            )
        )
    return out


@router.post("/initialize", response_model=PaymentOut, status_code=status.HTTP_201_CREATED)
def initialize_payment(
    payload: PaymentInitializeRequest,
    current_user: User = Depends(require_roles("client", "admin")),
    db: Session = Depends(get_db),
):
    return PaymentService.initialize_payment(
        db=db,
        project_id=payload.project_id,
        payer_id=current_user.id,
        amount=payload.amount,
        currency=payload.currency,
        provider=payload.provider,
        idempotency_key=payload.idempotency_key,
    )


def _is_payment_participant(db: Session, payment: Payment, current_user: User) -> bool:
    if current_user.role_name == "admin" or payment.payer_id == current_user.id:
        return True
    engagement = (
        db.query(ProjectEngagement)
        .filter(
            ProjectEngagement.project_id == payment.project_id,
            (ProjectEngagement.client_id == current_user.id)
            | (ProjectEngagement.contributor_id == current_user.id),
        )
        .first()
    )
    return engagement is not None


@router.post("/checkout-plan", response_model=PlanCheckoutOut, status_code=status.HTTP_201_CREATED)
def checkout_monetization_plan(
    payload: PlanCheckoutRequest,
    current_user: User = Depends(require_roles("client", "admin")),
    db: Session = Depends(get_db),
):
    """Initialize Paystack checkout for a server-priced Boost, Business Pro, or Cohort Pack."""
    plan_name, amount = PLAN_CATALOG[payload.plan_code]
    settings = get_settings()
    reference = f"p2p_{payload.plan_code}_{uuid.uuid4().hex[:12]}"

    result = PaymentService.initialize_paystack_transaction(
        email=current_user.email,
        amount=amount,
        currency=payload.currency,
        reference=reference,
        callback_url=f"{settings.frontend_url.rstrip('/')}/client/payments?plan={payload.plan_code}",
        metadata={
            "plan_code": payload.plan_code,
            "user_id": current_user.id,
            "usd_price": amount,
        },
        source_is_usd=True,
    )
    if result["paystack_configured"] and not result["ok"]:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Paystack could not start checkout: {result['gateway_message']}",
        )

    db.add(
        AuditLog(
            actor_id=current_user.id,
            action="billing.plan_checkout_initialized",
            resource_type="plan",
            resource_id=payload.plan_code,
            details={
                "usd_amount": amount,
                "charged_amount": result["charged_amount"],
                "charged_currency": result["charged_currency"],
                "reference": result["reference"],
            },
        )
    )
    db.commit()
    return PlanCheckoutOut(
        plan_code=payload.plan_code,
        plan_name=plan_name,
        amount=amount,
        currency=payload.currency,
        charged_amount=result["charged_amount"],
        charged_currency=result["charged_currency"],
        reference=result["reference"],
        checkout_url=result["checkout_url"],
        status="initialized",
        paystack_configured=result["paystack_configured"],
        gateway_message=result["gateway_message"],
    )


@router.get("/{payment_id}", response_model=PaymentOut)
def get_payment(
    payment_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    payment = db.get(Payment, payment_id)
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found")
    if not _is_payment_participant(db, payment, current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
    return payment


@router.post("/webhook")
async def payment_webhook(
    request: Request,
    x_paystack_signature: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    raw_body = await request.body()
    payload = await request.json()
    verified = PaymentService.verify_webhook_signature(raw_body, x_paystack_signature)
    event = PaymentService.record_webhook_event(
        db=db,
        provider="paystack",
        event_type=payload.get("event", "unknown"),
        payload=payload,
        verified=verified,
    )
    return {"received": True, "event_id": event.id, "signature_verified": verified}


@router.post("/{payment_id}/release", response_model=PaymentOut)
def release_escrow_payment(
    payment_id: str,
    payout_channel: str = "momo",
    payout_destination: str | None = None,
    current_user: User = Depends(require_roles("client", "admin")),
    db: Session = Depends(get_db),
):
    """Release funds from escrow to the contributor's Mobile Money or bank payout channel."""
    payment = db.get(Payment, payment_id)
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found")
    if payment.payer_id != current_user.id and current_user.role_name != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
    return PaymentService.release_escrow(
        db=db,
        payment=payment,
        actor_id=current_user.id,
        payout_channel=payout_channel,
        payout_destination=payout_destination,
    )


@router.post("/{payment_id}/dispute", response_model=PaymentOut)
def dispute_escrow_payment(
    payment_id: str,
    reason: str = "",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Freeze escrow payment in disputed state for admin review."""
    payment = db.get(Payment, payment_id)
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found")
    if not _is_payment_participant(db, payment, current_user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
    return PaymentService.dispute_escrow(db=db, payment=payment, actor_id=current_user.id, reason=reason)
