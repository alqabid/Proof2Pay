from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import get_current_user, require_roles
from app.models.payment import Payment
from app.models.user import User
from app.schemas.workflow import PaymentInitializeRequest, PaymentOut
from app.services.proof_of_work_service import PaymentService

router = APIRouter(prefix="/payments", tags=["Payments"])


@router.get("", response_model=list[PaymentOut])
def list_payments(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Payment)
    if current_user.role_name != "admin":
        query = query.filter(Payment.payer_id == current_user.id)
    return query.order_by(Payment.created_at.desc()).all()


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


@router.get("/{payment_id}", response_model=PaymentOut)
def get_payment(
    payment_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    payment = db.get(Payment, payment_id)
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found")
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
