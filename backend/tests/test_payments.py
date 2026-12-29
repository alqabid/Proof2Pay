import hashlib
import hmac
from uuid import uuid4

from app.core.config import get_settings
from app.services.proof_of_work_service import PaymentService


def _register_client(client) -> dict[str, str]:
    ip_header = {"X-Forwarded-For": f"198.51.100.{uuid4().int % 200 + 10}"}
    res = client.post(
        "/api/v1/auth/register",
        headers=ip_header,
        json={
            "full_name": "Pay Test Client",
            "email": f"pay_{uuid4().hex[:8]}@example.com",
            "password": "StrongPassword123!",
            "role": "client",
            "country": "Ghana",
        },
    )
    assert res.status_code == 201, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}", **ip_header}


def test_payments_health_and_my_plan_endpoints(client):
    health = client.get("/api/v1/payments/health")
    assert health.status_code == 200, health.text
    h_data = health.json()
    assert "paystack_configured" in h_data
    assert "paystack_mode" in h_data
    assert "secret" not in h_data

    headers = _register_client(client)
    plan = client.get("/api/v1/payments/my-plan", headers=headers)
    assert plan.status_code == 200, plan.text
    assert plan.json()["plan_tier"] == "free"


def test_plan_checkout_converts_currency_and_falls_back_from_usd_to_ghs(client, monkeypatch):
    headers = _register_client(client)
    calls = []

    class DummyResponse:
        def __init__(self, status_code, body):
            self.status_code = status_code
            self._body = body
            self.text = str(body)

        def json(self):
            return self._body

    def fake_post(url, headers=None, json=None, timeout=15.0):
        calls.append(json)
        if json["currency"] == "USD":
            return DummyResponse(400, {"status": False, "message": "Currency not supported by merchant"})
        return DummyResponse(
            200,
            {
                "status": True,
                "data": {
                    "authorization_url": "https://checkout.paystack.com/test123",
                    "reference": "p2p_business_pro_retry",
                },
            },
        )

    try:
        monkeypatch.setenv("PAYSTACK_SECRET_KEY", "sk_test_dummy123")
        get_settings.cache_clear()
        monkeypatch.setattr("app.services.proof_of_work_service.httpx.post", fake_post)

        res = client.post(
            "/api/v1/payments/checkout-plan",
            headers=headers,
            json={"plan_code": "business_pro", "currency": "USD", "idempotency_key": f"key_{uuid4().hex}"},
        )
        assert res.status_code == 201, res.text
        data = res.json()
        assert data["amount"] == 29.0
        assert data["charged_currency"] == "GHS"
        assert data["charged_amount"] == 449.5
        assert data["checkout_url"] == "https://checkout.paystack.com/test123"
        assert len(calls) == 2
        assert calls[1]["currency"] == "GHS"
    finally:
        monkeypatch.undo()
        get_settings.cache_clear()


def test_verify_paystack_reference_activates_business_pro_plan(client, monkeypatch):
    headers = _register_client(client)

    class DummyResponse:
        status_code = 200
        text = "ok"

        def json(self):
            return {
                "status": True,
                "data": {
                    "status": "success",
                    "amount": 44950,
                    "currency": "GHS",
                    "metadata": {"plan_code": "business_pro"},
                },
            }

    try:
        monkeypatch.setenv("PAYSTACK_SECRET_KEY", "sk_test_dummy123")
        get_settings.cache_clear()
        monkeypatch.setattr(
            "app.services.proof_of_work_service.httpx.get",
            lambda *args, **kwargs: DummyResponse(),
        )

        verify = client.get("/api/v1/payments/verify/p2p_business_pro_abc123", headers=headers)
        assert verify.status_code == 200, verify.text
        v_data = verify.json()
        assert v_data["verified"] is True
        assert v_data["plan_tier"] == "business_pro"

        plan = client.get("/api/v1/payments/my-plan", headers=headers)
        assert plan.status_code == 200, plan.text
        assert plan.json()["plan_tier"] == "business_pro"
    finally:
        monkeypatch.undo()
        get_settings.cache_clear()


def test_webhook_signature_uses_paystack_secret_key_fallback(monkeypatch):
    raw_body = b'{"event":"charge.success","data":{"reference":"ref_123"}}'
    secret = "sk_test_webhook_fallback"
    sig = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha512).hexdigest()
    try:
        monkeypatch.setenv("PAYSTACK_WEBHOOK_SECRET", "")
        monkeypatch.setenv("PAYSTACK_SECRET_KEY", secret)
        get_settings.cache_clear()
        assert PaymentService.verify_webhook_signature(raw_body, sig) is True
        assert PaymentService.verify_webhook_signature(raw_body, "bad_sig") is False
    finally:
        monkeypatch.undo()
        get_settings.cache_clear()
