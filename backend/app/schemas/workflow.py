from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel, Field, computed_field


class MilestoneCreateRequest(BaseModel):
    title: str = Field(min_length=3, max_length=180)
    description: str = ""
    due_date: date | None = None
    order_index: int = 1


class SubmissionCreateRequest(BaseModel):
    milestone_id: str | None = None
    summary: str = Field(min_length=10)
    file_urls: list[str] = []


class SubmissionReviewRequest(BaseModel):
    decision: Literal["approved", "revision_requested"]
    feedback: str = ""


class CertificateOut(BaseModel):
    id: str
    proof_of_work_id: str
    contributor_id: str
    project_id: str
    certificate_number: str
    recipient_name: str
    project_title: str
    client_or_organisation: str
    role_performed: str
    skills_demonstrated: list[str]
    deliverables: list[str]
    issued_at: date
    verification_hash: str

    model_config = {"from_attributes": True}


class ProofOfWorkOut(BaseModel):
    id: str
    contributor_id: str
    project_id: str
    project_title: str
    client_or_organisation: str
    role_performed: str
    summary: str
    skills_demonstrated: list[str]
    deliverables: list[str]
    completion_date: date
    verification_status: str
    client_feedback: str | None = None
    certificate: CertificateOut | None = None

    model_config = {"from_attributes": True}


class PaymentInitializeRequest(BaseModel):
    project_id: str
    amount: float = Field(gt=0)
    currency: str = "USD"
    provider: Literal["paystack", "hubtel", "flutterwave"] = "paystack"
    idempotency_key: str = Field(min_length=8, max_length=128)


class PlanCheckoutRequest(BaseModel):
    plan_code: Literal["job_boost", "business_pro", "cohort_pack"]
    currency: Literal["USD", "GHS", "NGN", "KES", "ZAR", "XOF"] = "USD"
    idempotency_key: str = Field(min_length=8, max_length=128)


class PlanCheckoutOut(BaseModel):
    plan_code: str
    plan_name: str
    amount: float
    currency: str
    charged_amount: float | None = None
    charged_currency: str | None = None
    reference: str
    checkout_url: str | None = None
    status: str
    paystack_configured: bool = False
    gateway_message: str | None = None


class PaymentOut(BaseModel):
    id: str
    project_id: str
    project_title: str | None = None
    counterparty: str | None = None
    provider: str
    amount: float
    currency: str
    status: str
    escrow_status: str = "initialized"
    payout_channel: str | None = None
    checkout_url: str | None = None
    provider_reference: str | None = None
    created_at: datetime | None = None
    gateway_message: str | None = None

    @computed_field
    @property
    def platform_fee(self) -> float:
        return round(float(self.amount) * 0.05, 2)

    @computed_field
    @property
    def net_payout(self) -> float:
        return round(float(self.amount) - self.platform_fee, 2)

    model_config = {"from_attributes": True}


class PaymentVerifyOut(BaseModel):
    verified: bool
    status: str
    reference: str
    amount: float | None = None
    currency: str | None = None
    plan_code: str | None = None
    plan_tier: str | None = None
    message: str
