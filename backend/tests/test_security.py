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


def test_contributor_profile_redacts_private_fields_for_anonymous(client):
    headers = _register_and_login(client, f"priv_{uuid4().hex[:8]}@example.com", role="contributor")
    me = client.get("/api/v1/users/me", headers=headers).json()
    patch_res = client.patch(
        "/api/v1/contributors/profile",
        headers=headers,
        json={
            "resume_text": "Private CV content",
            "resume_filename": "private_cv.pdf",
            "social_links": {
                "whatsapp": "+233201112222",
                "github": "https://github.com/example",
            },
        },
    )
    assert patch_res.status_code == 200, patch_res.text

    anon = client.get(f"/api/v1/contributors/{me['id']}")
    assert anon.status_code == 200, anon.text
    anon_data = anon.json()
    assert anon_data["has_resume"] is True
    assert anon_data["resume_text"] is None
    assert anon_data["resume_filename"] is None
    assert "whatsapp" not in anon_data["social_links"]
    assert anon_data["social_links"]["github"] == "https://github.com/example"

    auth = client.get(f"/api/v1/contributors/{me['id']}", headers=headers)
    assert auth.status_code == 200, auth.text
    auth_data = auth.json()
    assert auth_data["resume_text"] == "Private CV content"
    assert auth_data["resume_filename"] == "private_cv.pdf"
    assert auth_data["social_links"]["whatsapp"] == "+233201112222"


def test_anonymous_storage_upload_restricted_to_public_folders(client):
    blocked = client.post(
        "/api/v1/storage/upload",
        data={"folder": "documents"},
        files={"file": ("doc.pdf", b"%PDF-1.4 test", "application/pdf")},
    )
    assert blocked.status_code == 401

    allowed = client.post(
        "/api/v1/storage/upload",
        data={"folder": "cvs"},
        files={"file": ("cv.pdf", b"%PDF-1.4 test", "application/pdf")},
    )
    assert allowed.status_code == 201, allowed.text


def test_whatsapp_send_code_disabled_in_production(client, monkeypatch):
    from app.core.config import get_settings

    try:
        monkeypatch.setenv("APP_ENV", "production")
        get_settings.cache_clear()
        res = client.post(
            "/api/v1/auth/whatsapp/send-code",
            json={"whatsapp_number": "+233240000001"},
        )
        assert res.status_code == 503
    finally:
        monkeypatch.undo()
        get_settings.cache_clear()


def test_reset_and_verify_tokens_reject_token_confusion(client):
    email = f"tok_{uuid4().hex[:8]}@example.com"
    headers = _register_and_login(client, email, role="client")
    access_token = headers["Authorization"].split()[1]

    forgot = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": email},
    )
    assert forgot.status_code == 200, forgot.text
    reset_token = forgot.json().get("reset_token")
    assert reset_token

    me_with_reset = client.get(
        "/api/v1/users/me",
        headers={"Authorization": f"Bearer {reset_token}"},
    )
    assert me_with_reset.status_code == 401

    reset_with_access = client.post(
        "/api/v1/auth/reset-password",
        json={"token": access_token, "new_password": "NewStrongPassword123!"},
    )
    assert reset_with_access.status_code == 400

    verify_with_access = client.post(
        "/api/v1/auth/verify-email",
        json={"token": access_token},
    )
    assert verify_with_access.status_code == 400

    valid_reset = client.post(
        "/api/v1/auth/reset-password",
        json={"token": reset_token, "new_password": "NewStrongPassword123!"},
    )
    assert valid_reset.status_code == 200, valid_reset.text


def test_google_auth_never_imports_google_avatar(client):
    email = f"gphoto_{uuid4().hex[:8]}@example.com"
    res = client.post(
        "/api/v1/auth/google",
        json={
            "email": email,
            "full_name": "Google Photo Test",
            "role": "contributor",
            "avatar_url": "https://lh3.googleusercontent.com/a/some-google-photo",
        },
    )
    assert res.status_code == 200, res.text
    assert res.json()["user"]["avatar_url"] is None

    token = res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    set_custom = client.patch(
        "/api/v1/users/me",
        headers=headers,
        json={"avatar_url": "/uploads/avatars/custom.jpg"},
    )
    assert set_custom.status_code == 200, set_custom.text
    assert set_custom.json()["avatar_url"] == "/uploads/avatars/custom.jpg"

    clear_custom = client.patch(
        "/api/v1/users/me",
        headers=headers,
        json={"avatar_url": ""},
    )
    assert clear_custom.status_code == 200, clear_custom.text
    assert clear_custom.json()["avatar_url"] is None


def test_contributor_cover_image_update_and_clear(client):
    headers = _register_and_login(client, f"cover_{uuid4().hex[:8]}@example.com", role="contributor")
    set_cover = client.patch(
        "/api/v1/contributors/profile",
        headers=headers,
        json={
            "offered_fields": ["Web Development"],
            "cover_image_url": "/uploads/covers/my-banner.jpg",
        },
    )
    assert set_cover.status_code == 200, set_cover.text
    assert set_cover.json()["cover_image_url"] == "/uploads/covers/my-banner.jpg"
    assert set_cover.json()["offered_fields"] == ["Web Development"]

    preset_cover = client.patch(
        "/api/v1/contributors/profile",
        headers=headers,
        json={"cover_image_url": "preset:slate"},
    )
    assert preset_cover.status_code == 200, preset_cover.text
    assert preset_cover.json()["cover_image_url"] == "preset:slate"
    assert preset_cover.json()["offered_fields"] == ["Web Development"]

    clear_cover = client.patch(
        "/api/v1/contributors/profile",
        headers=headers,
        json={"cover_image_url": ""},
    )
    assert clear_cover.status_code == 200, clear_cover.text
    assert clear_cover.json()["cover_image_url"] is None



