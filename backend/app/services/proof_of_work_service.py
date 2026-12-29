from datetime import date
import hashlib
import hmac
import logging
import uuid

import httpx
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

logger = logging.getLogger("proof2pay.payments")

FX_RATES_FROM_USD: dict[str, float] = {
    "USD": 1.0,
    "GHS": 15.5,
    "NGN": 1600.0,
    "KES": 130.0,
    "ZAR": 18.5,
    "XOF": 600.0,
}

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
    def convert_from_usd(usd_amount: float, target_currency: str) -> tuple[float, str]:
        cur = (target_currency or "USD").upper()
        rate = FX_RATES_FROM_USD.get(cur, 1.0)
        return round(float(usd_amount) * rate, 2), cur

    @staticmethod
    def initialize_paystack_transaction(
        *,
        email: str,
        amount: float,
        currency: str,
        reference: str,
        callback_url: str,
        metadata: dict,
        source_is_usd: bool = False,
    ) -> dict:
        settings = get_settings()
        if not settings.paystack_secret_key:
            return {
                "ok": False,
                "paystack_configured": False,
                "checkout_url": None,
                "reference": reference,
                "charged_amount": round(float(amount), 2),
                "charged_currency": (currency or "USD").upper(),
                "gateway_message": (
                    "Paystack secret key is not configured on the server yet. "
                    "Add PAYSTACK_SECRET_KEY in Render to enable live Mobile Money and card checkout."
                ),
            }

        target_cur = (currency or settings.paystack_default_currency).upper()
        if source_is_usd:
            charge_amount, charge_currency = PaymentService.convert_from_usd(amount, target_cur)
        else:
            charge_amount, charge_currency = round(float(amount), 2), target_cur

        def _post(cur: str, amt: float, ref: str) -> tuple[int, dict]:
            resp = httpx.post(
                "https://api.paystack.co/transaction/initialize",
                headers={"Authorization": f"Bearer {settings.paystack_secret_key}"},
                json={
                    "email": email,
                    "amount": int(round(amt * 100)),
                    "currency": cur,
                    "reference": ref,
                    "callback_url": callback_url,
                    "channels": ["card", "mobile_money", "bank", "ussd", "bank_transfer"],
                    "metadata": metadata,
                },
                timeout=15.0,
            )
            try:
                body = resp.json()
            except Exception:
                body = {"status": False, "message": resp.text[:200]}
            return resp.status_code, body

        try:
            code, body = _post(charge_currency, charge_amount, reference)
            msg = str(body.get("message") or "")
            default_cur = (settings.paystack_default_currency or "GHS").upper()

            if (
                (code != 200 or not body.get("status"))
                and "currency" in msg.lower()
                and charge_currency != default_cur
            ):
                # Merchant account does not support requested currency (commonly USD); convert to default currency and retry once.
                if source_is_usd:
                    retry_amount, retry_currency = PaymentService.convert_from_usd(amount, default_cur)
                else:
                    usd_equiv = charge_amount / FX_RATES_FROM_USD.get(charge_currency, 1.0)
                    retry_amount, retry_currency = PaymentService.convert_from_usd(usd_equiv, default_cur)
                retry_ref = f"{reference}_{default_cur.lower()}"
                logger.info(
                    "Paystack rejected %s (%s); retrying with %s %s",
                    charge_currency,
                    msg,
                    retry_currency,
                    retry_amount,
                )
                code, body = _post(retry_currency, retry_amount, retry_ref)
                charge_amount, charge_currency, reference = retry_amount, retry_currency, retry_ref
                msg = str(body.get("message") or "")

            if code == 200 and body.get("status") is True:
                data = body.get("data") or {}
                auth_url = data.get("authorization_url")
                if auth_url:
                    return {
                        "ok": True,
                        "paystack_configured": True,
                        "checkout_url": auth_url,
                        "reference": data.get("reference") or reference,
                        "charged_amount": charge_amount,
                        "charged_currency": charge_currency,
                        "gateway_message": None,
                    }

            logger.warning("Paystack init failed (%s): %s", code, msg or body)
            return {
                "ok": False,
                "paystack_configured": True,
                "checkout_url": None,
                "reference": reference,
                "charged_amount": charge_amount,
                "charged_currency": charge_currency,
                "gateway_message": msg or f"Paystack returned HTTP {code}",
            }
        except httpx.HTTPError as exc:
            logger.warning("Paystack HTTP error: %s", exc)
            return {
                "ok": False,
                "paystack_configured": True,
                "checkout_url": None,
                "reference": reference,
                "charged_amount": charge_amount,
                "charged_currency": charge_currency,
                "gateway_message": "Could not reach Paystack right now. Please try again.",
            }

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
        charged_amount = amount
        charged_currency = currency.upper()

        if provider == "paystack":
            payer = db.get(User, payer_id)
            result = PaymentService.initialize_paystack_transaction(
                email=payer.email if payer else "client@proof2pay.africa",
                amount=amount,
                currency=currency,
                reference=reference,
                callback_url=f"{settings.frontend_url.rstrip('/')}/client/payments?type=escrow",
                metadata={"project_id": project_id, "payer_id": payer_id, "type": "escrow"},
                source_is_usd=False,
            )
            if result["paystack_configured"] and not result["ok"]:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail=f"Paystack checkout error: {result['gateway_message']}",
                )
            checkout_url = result["checkout_url"]
            reference = result["reference"]
            charged_amount = result["charged_amount"]
            charged_currency = result["charged_currency"]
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
                        "redirect_url": f"{settings.frontend_url.rstrip('/')}/client/payments",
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
            amount=charged_amount,
            currency=charged_currency,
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
    def verify_paystack_reference(db: Session, reference: str, current_user: User) -> dict:
        settings = get_settings()
        if not settings.paystack_secret_key:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Paystack is not configured on this server.",
            )
        try:
            resp = httpx.get(
                f"https://api.paystack.co/transaction/verify/{reference}",
                headers={"Authorization": f"Bearer {settings.paystack_secret_key}"},
                timeout=15.0,
            )
            body = resp.json()
        except Exception as exc:
            logger.warning("Paystack verify error for %s: %s", reference, exc)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Could not verify transaction with Paystack right now.",
            ) from exc

        data = body.get("data") or {}
        tx_status = str(data.get("status") or "pending")
        if resp.status_code == 200 and body.get("status") is True and tx_status == "success":
            metadata = data.get("metadata") or {}
            plan_code = metadata.get("plan_code")
            if not plan_code:
                for code in ("business_pro", "cohort_pack", "job_boost"):
                    if f"p2p_{code}_" in reference:
                        plan_code = code
                        break

            paid_amount = round(float(data.get("amount", 0)) / 100.0, 2)
            paid_currency = str(data.get("currency") or "")

            payment = (
                db.query(Payment)
                .filter(Payment.provider_reference == reference)
                .first()
            )
            if payment:
                payment.status = "settled"
                if payment.escrow_status != "released":
                    payment.escrow_status = "held_in_escrow"

            if plan_code in ("business_pro", "cohort_pack"):
                current_user.plan_tier = plan_code
                current_user.plan_reference = reference
                db.add(
                    AuditLog(
                        actor_id=current_user.id,
                        action="billing.plan_activated",
                        resource_type="plan",
                        resource_id=plan_code,
                        details={"reference": reference, "amount": paid_amount, "currency": paid_currency},
                    )
                )
            elif plan_code == "job_boost":
                db.add(
                    AuditLog(
                        actor_id=current_user.id,
                        action="billing.job_boost_activated",
                        resource_type="plan",
                        resource_id=plan_code,
                        details={"reference": reference, "amount": paid_amount, "currency": paid_currency},
                    )
                )

            db.commit()
            db.refresh(current_user)
            return {
                "verified": True,
                "status": "success",
                "reference": reference,
                "amount": paid_amount,
                "currency": paid_currency,
                "plan_code": plan_code,
                "plan_tier": current_user.plan_tier,
                "message": (
                    "Payment verified and your plan is now active!"
                    if plan_code in ("business_pro", "cohort_pack")
                    else "Payment verified and confirmed via Paystack."
                ),
            }

        return {
            "verified": False,
            "status": tx_status,
            "reference": reference,
            "amount": None,
            "currency": None,
            "plan_code": None,
            "plan_tier": current_user.plan_tier,
            "message": str(body.get("message") or f"Payment status is '{tx_status}'."),
        }

    @staticmethod
    def verify_webhook_signature(raw_body: bytes, signature: str | None) -> bool:
        settings = get_settings()
        secret = settings.paystack_webhook_secret or settings.paystack_secret_key
        if not secret or not signature:
            return False
        digest = hmac.new(
            secret.encode("utf-8"),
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
