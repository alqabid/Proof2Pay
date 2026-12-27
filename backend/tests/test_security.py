from uuid import uuid4


def _register_and_login(client, email: str, role: str = "client") -> dict[str, str]:
    password = "StrongPassword123!"
    ip_header = {"X-Forwarded-For": f"198.51.100.{uuid4().int % 200 + 10}"}
    reg = client.post(
        "/api/v1/auth/register",
        headers=ip_header,
        json={
            "email": email,
            "password": password,
            "full_name": "Security Test User",
            "role": role,
            "country": "Ghana",
        },
    )
    assert reg.status_code in (200, 201), reg.text
    token = reg.json()["access_token"]
    return {"Authorization": f"Bearer {token}", **ip_header}


def test_security_headers_present(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.headers.get("X-Content-Type-Options") == "nosniff"
    assert res.headers.get("X-Frame-Options") == "DENY"
    assert res.headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"
    assert "camera=()" in res.headers.get("Permissions-Policy", "")


def test_storage_upload_rejects_dangerous_extensions(client):
    headers = _register_and_login(client, f"upload_{uuid4().hex[:8]}@example.com")
    res = client.post(
        "/api/v1/storage/upload",
        headers=headers,
        files={"file": ("payload.html", b"<script>alert(1)</script>", "text/html")},
    )
    assert res.status_code == 400


def test_ssrf_guard_blocks_loopback_preview_link(client):
    headers = _register_and_login(client, f"ssrf_{uuid4().hex[:8]}@example.com", role="contributor")
    res = client.post(
        "/api/v1/contributors/work/preview-link",
        headers=headers,
        json={"url": "http://127.0.0.1:8000/health"},
    )
    assert res.status_code == 400


def test_hiring_idor_blocks_non_owner(client):
    owner_headers = _register_and_login(client, f"owner_{uuid4().hex[:8]}@example.com")
    attacker_headers = _register_and_login(client, f"attacker_{uuid4().hex[:8]}@example.com")

    vac_res = client.post(
        "/api/v1/hiring/vacancies",
        headers=owner_headers,
        json={
            "poster_name": "Acme Africa",
            "company_name": "Acme Africa",
            "post_as": "company",
            "title": "Backend Security Engineer",
            "category": "Technology & Software",
            "employment_type": "Full-time",
            "work_mode": "Remote",
            "location": "Accra, Ghana",
            "summary": "Build secure fintech APIs across Africa.",
            "requirements": ["Python", "FastAPI"],
            "responsibilities": ["Security reviews"],
        },
    )
    assert vac_res.status_code in (200, 201), vac_res.text
    vacancy_id = vac_res.json()["id"]

    app_res = client.post(
        f"/api/v1/hiring/vacancies/{vacancy_id}/apply",
        json={
            "applicant_name": "Candidate One",
            "applicant_email": "candidate@example.com",
            "cover_note": "I have 5 years of FastAPI experience.",
        },
    )
    assert app_res.status_code in (200, 201), app_res.text
    application_id = app_res.json()["id"]

    list_res = client.get(
        f"/api/v1/hiring/vacancies/{vacancy_id}/applications",
        headers=attacker_headers,
    )
    assert list_res.status_code == 403

    patch_res = client.patch(
        f"/api/v1/hiring/applications/{application_id}",
        headers=attacker_headers,
        json={"status": "shortlisted"},
    )
    assert patch_res.status_code == 403


def test_auth_rate_limit_blocks_brute_force(client):
    ip_header = {"X-Forwarded-For": f"203.0.113.{uuid4().int % 200 + 10}"}
    last_status = None
    for _ in range(21):
        res = client.post(
            "/api/v1/auth/login",
            headers=ip_header,
            json={"email": "nobody@example.com", "password": "wrongpassword"},
        )
        last_status = res.status_code
    assert last_status == 429


def test_storage_upload_rejects_spoofed_magic_bytes(client):
    headers = _register_and_login(client, f"magic_{uuid4().hex[:8]}@example.com")
    res = client.post(
        "/api/v1/storage/upload",
        headers=headers,
        files={"file": ("spoofed.pdf", b"MZ\x90\x00not_actually_a_pdf", "application/pdf")},
    )
    assert res.status_code == 400


def test_workspace_idor_blocks_unrelated_user(client):
    owner_headers = _register_and_login(client, f"ws_owner_{uuid4().hex[:8]}@example.com", role="client")
    attacker_headers = _register_and_login(client, f"ws_attacker_{uuid4().hex[:8]}@example.com", role="client")

    proj_res = client.post(
        "/api/v1/projects",
        headers=owner_headers,
        json={
            "title": "Confidential Fintech Build",
            "overview": "Private project scope and payment details.",
            "category": "Technology & Software",
            "required_skills": ["Python"],
            "budget_min": 500,
            "budget_max": 900,
            "duration_weeks": 4,
        },
    )
    assert proj_res.status_code in (200, 201), proj_res.text
    project_id = proj_res.json()["id"]

    ws_res = client.get(f"/api/v1/projects/{project_id}/workspace", headers=attacker_headers)
    assert ws_res.status_code == 403


def test_plan_checkout_enforces_server_pricing_and_role(client):
    client_headers = _register_and_login(client, f"bill_client_{uuid4().hex[:8]}@example.com", role="client")
    talent_headers = _register_and_login(client, f"bill_talent_{uuid4().hex[:8]}@example.com", role="contributor")

    ok = client.post(
        "/api/v1/payments/checkout-plan",
        headers=client_headers,
        json={"plan_code": "business_pro", "currency": "USD", "idempotency_key": f"plan_{uuid4().hex}"},
    )
    assert ok.status_code == 201, ok.text
    assert ok.json()["amount"] == 29.0

    forbidden = client.post(
        "/api/v1/payments/checkout-plan",
        headers=talent_headers,
        json={"plan_code": "job_boost", "currency": "USD", "idempotency_key": f"plan_{uuid4().hex}"},
    )
    assert forbidden.status_code == 403



