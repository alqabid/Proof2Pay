from typing import Optional

from sqlalchemy import JSON, ForeignKey, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.base import TimestampMixin, UUIDPrimaryKeyMixin


class Payment(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "payments"

    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"), index=True, nullable=False)
    payer_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)
    payee_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id"))
    provider: Mapped[str] = mapped_column(String(40), default="paystack")  # paystack | hubtel | flutterwave
    amount: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="USD")
    idempotency_key: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    provider_reference: Mapped[Optional[str]] = mapped_column(String(128), unique=True)
    status: Mapped[str] = mapped_column(
        String(32), default="initialized", index=True
    )  # initialized | authorized | settled | failed | refunded
    escrow_status: Mapped[str] = mapped_column(
        String(32), default="initialized", index=True
    )  # initialized | held_in_escrow | released | disputed
    payout_channel: Mapped[Optional[str]] = mapped_column(String(32))  # momo | bank | card
    payout_destination: Mapped[Optional[str]] = mapped_column(String(160))
    checkout_url: Mapped[Optional[str]] = mapped_column(Text)


class Transaction(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "transactions"

    payment_id: Mapped[str] = mapped_column(ForeignKey("payments.id"), index=True, nullable=False)
    tx_type: Mapped[str] = mapped_column(String(40), nullable=False)  # charge | payout | refund
    amount: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="USD")
    status: Mapped[str] = mapped_column(String(32), default="pending")


class Invoice(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "invoices"

    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"), index=True, nullable=False)
    invoice_number: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    amount: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="USD")
    status: Mapped[str] = mapped_column(String(32), default="unpaid")


class PaymentEvent(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "payment_events"

    payment_id: Mapped[Optional[str]] = mapped_column(ForeignKey("payments.id"), index=True)
    provider: Mapped[str] = mapped_column(String(40), nullable=False)
    event_type: Mapped[str] = mapped_column(String(80), nullable=False)
    raw_payload: Mapped[dict] = mapped_column(JSON, default=dict)
    signature_verified: Mapped[str] = mapped_column(String(16), default="false")
