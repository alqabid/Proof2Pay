from datetime import date
import hashlib
import hmac
import uuid

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.admin import AuditLog
from app.models.payment import Payment, PaymentEvent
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

        payment = Payment(
            project_id=project_id,
            payer_id=payer_id,
            provider=provider,
            amount=amount,
            currency=currency,
            idempotency_key=idempotency_key,
            provider_reference=f"p2p_{provider}_{uuid.uuid4().hex[:12]}",
            status="initialized",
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
        if payment and verified and event_type == "charge.success":
            payment.status = "settled"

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
