from datetime import date
import hashlib
import hmac
import uuid

import httpx
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.admin import AuditLog
from app.models.payment import Payment, PaymentEvent, Transaction
from app.models.project import Project, ProjectDeliverable
from app.models.proof_of_work import Certificate, ProofOfWork, VerificationRecord
from app.models.user import ClientProfile, User


class ProofOfWorkService:
    """Generates and verifies Proof of Work records strictly from human approvals."""

    @staticmethod
    def create_verified_record(
        db: Session,
        project: Project,
        contributor: User,
        client: User,
        role_performed: str,
        summary: str,
        client_feedback: str = "",
    ) -> ProofOfWork:
        client_profile = (
            db.query(ClientProfile).filter(ClientProfile.user_id == client.id).first()
        )
        org_name = client_profile.business_name if client_profile else client.full_name
        deliverables = [
            d.title
            for d in db.query(ProjectDeliverable)
            .filter(ProjectDeliverable.project_id == project.id)
            .all()
        ]

        record = ProofOfWork(
            contributor_id=contributor.id,
            project_id=project.id,
            client_id=client.id,
            project_title=project.title,
            client_or_organisation=org_name,
            role_performed=role_performed,
            summary=summary,
            skills_demonstrated=project.required_skills or [],
            deliverables=deliverables,
            completion_date=date.today(),
            verification_status="verified",
            client_feedback=client_feedback,
        )
        db.add(record)
        db.flush()

        verification = VerificationRecord(
            proof_of_work_id=record.id,
            verified_by_user_id=client.id,
            verification_method="client_signoff",
            notes="Verified upon client project acceptance.",
        )
        db.add(verification)

        # Issue a branded Proof2Pay Completion Certificate
        country_code = (contributor.country or "AF")[:2].upper()
        cert_num = f"P2P-{date.today().year}-{country_code}-{uuid.uuid4().hex[:6].upper()}"
        digest_input = f"{cert_num}|{record.id}|{contributor.id}|{project.id}|{date.today().isoformat()}"
        cert_hash = hashlib.sha256(digest_input.encode("utf-8")).hexdigest()[:24]

        certificate = Certificate(
            proof_of_work_id=record.id,
            contributor_id=contributor.id,
            project_id=project.id,
            certificate_number=cert_num,
            recipient_name=contributor.full_name,
            project_title=project.title,
            client_or_organisation=org_name,
            role_performed=role_performed,
            skills_demonstrated=project.required_skills or [],
            deliverables=deliverables,
            issued_at=date.today(),
            verification_hash=cert_hash,
        )
        db.add(certificate)
        db.commit()
        db.refresh(record)
        return record


class PaymentService:
    """Idempotent payment orchestration; AI never touches financial records."""

    @staticmethod
    def initialize_payment(
        db: Session,
        project_id: str,
        payer_id: str,
        amount: float,
        currency: str,
        provider: str,
        idempotency_key: str,
    ) -> Payment:
        existing = (
            db.query(Payment).filter(Payment.idempotency_key == idempotency_key).first()
        )
        if existing:
            return existing

        settings = get_settings()
        reference = f"p2p_{provider}_{uuid.uuid4().hex[:12]}"
        checkout_url: str | None = None

        if provider == "paystack" and settings.paystack_secret_key:
            try:
                payer = db.get(User, payer_id)
                resp = httpx.post(
                    "https://api.paystack.co/transaction/initialize",
                    headers={"Authorization": f"Bearer {settings.paystack_secret_key}"},
                    json={
                        "email": payer.email if payer else "client@proof2pay.africa",
                        "amount": int(round(amount * 100)),
                        "currency": currency.upper(),
                        "reference": reference,
                    },
                    timeout=10.0,
                )
                if resp.status_code == 200:
                    data = resp.json().get("data", {})
                    checkout_url = data.get("authorization_url")
                    reference = data.get("reference") or reference
            except httpx.HTTPError:
                pass
        elif provider == "flutterwave" and settings.flutterwave_secret_key:
            try:
                payer = db.get(User, payer_id)
                resp = httpx.post(
                    "https://api.flutterwave.com/v3/payments",
                    headers={"Authorization": f"Bearer {settings.flutterwave_secret_key}"},
                    json={
                        "tx_ref": reference,
                        "amount": amount,
                        "currency": currency.upper(),
                        "customer": {"email": payer.email if payer else "client@proof2pay.africa"},
                        "redirect_url": "https://proof2pay.vercel.app/client/payments",
                    },
                    timeout=10.0,
                )
                if resp.status_code in (200, 201):
                    checkout_url = resp.json().get("data", {}).get("link")
            except httpx.HTTPError:
                pass

        payment = Payment(
            project_id=project_id,
            payer_id=payer_id,
            provider=provider,
            amount=amount,
            currency=currency,
            idempotency_key=idempotency_key,
            provider_reference=reference,
            status="initialized",
            escrow_status="initialized",
            checkout_url=checkout_url,
        )
        db.add(payment)
        db.add(
            AuditLog(
                actor_id=payer_id,
                action="payment.initialized",
                resource_type="payment",
                resource_id=payment.idempotency_key,
                details={"provider": provider, "amount": amount, "currency": currency},
            )
        )
        db.commit()
        db.refresh(payment)
        return payment

    @staticmethod
    def release_escrow(
        db: Session,
        payment: Payment,
        actor_id: str,
        payout_channel: str = "momo",
        payout_destination: str | None = None,
    ) -> Payment:
        """Transition a payment from escrow to released, compute server-side platform fee, and record audit trail."""
        if payment.escrow_status == "released":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Escrow funds have already been released.",
            )
        if payment.escrow_status == "disputed":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot release disputed escrow funds until resolved.",
            )

        settings = get_settings()
        gross = float(payment.amount)
        platform_fee = round(gross * settings.platform_fee_rate, 2)
        net_payout = round(gross - platform_fee, 2)

        payment.escrow_status = "released"
        payment.status = "settled"
        payment.payout_channel = payout_channel
        if payout_destination:
            payment.payout_destination = payout_destination
        db.add(
            Transaction(
                payment_id=payment.id,
                tx_type="platform_fee",
                amount=platform_fee,
                currency=payment.currency,
                status="settled",
            )
        )
        db.add(
            Transaction(
                payment_id=payment.id,
                tx_type="payout",
                amount=net_payout,
                currency=payment.currency,
                status="settled",
            )
        )
        db.add(
            AuditLog(
                actor_id=actor_id,
                action="payment.escrow_released",
                resource_type="payment",
                resource_id=payment.id,
                details={
                    "gross_amount": gross,
                    "platform_fee": platform_fee,
                    "net_payout": net_payout,
                    "currency": payment.currency,
                    "channel": payout_channel,
                },
            )
        )
        db.commit()
        db.refresh(payment)
        return payment

    @staticmethod
    def dispute_escrow(db: Session, payment: Payment, actor_id: str, reason: str = "") -> Payment:
        """Freeze escrow funds in disputed state for admin review."""
        payment.escrow_status = "disputed"
        db.add(
            AuditLog(
                actor_id=actor_id,
                action="payment.escrow_disputed",
                resource_type="payment",
                resource_id=payment.id,
                details={"reason": reason},
            )
        )
        db.commit()
        db.refresh(payment)
        return payment

    @staticmethod
    def verify_webhook_signature(raw_body: bytes, signature: str | None) -> bool:
        settings = get_settings()
        if not settings.paystack_webhook_secret:
            return False
        if not signature:
            return False
        digest = hmac.new(
            settings.paystack_webhook_secret.encode("utf-8"),
            raw_body,
            hashlib.sha512,
        ).hexdigest()
        return hmac.compare_digest(digest, signature)

    @staticmethod
    def record_webhook_event(
        db: Session,
        provider: str,
        event_type: str,
        payload: dict,
        verified: bool,
    ) -> PaymentEvent:
        reference = payload.get("data", {}).get("reference")
        payment = (
            db.query(Payment).filter(Payment.provider_reference == reference).first()
            if reference
            else None
        )
        already_processed = (
            db.query(PaymentEvent)
            .filter(
                PaymentEvent.payment_id == payment.id,
                PaymentEvent.event_type == event_type,
                PaymentEvent.signature_verified == "true",
            )
            .first()
            if payment and verified
            else None
        )
        if payment and verified and event_type == "charge.success" and not already_processed:
            payment.status = "settled"
            payment.escrow_status = "held_in_escrow"

        event = PaymentEvent(
            payment_id=payment.id if payment else None,
            provider=provider,
            event_type=event_type,
            raw_payload=payload,
            signature_verified="true" if verified else "false",
        )
        db.add(event)
        db.commit()
        db.refresh(event)
        return event
