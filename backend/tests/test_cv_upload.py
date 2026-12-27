from uuid import uuid4


def test_cv_upload_parse_merges_skills_and_resolves_by_user_id(client):
    email = f"cv_{uuid4().hex[:8]}@example.com"
    ip_header = {"X-Forwarded-For": f"198.51.100.{uuid4().int % 200 + 10}"}
    reg = client.post(
        "/api/v1/auth/register",
        headers=ip_header,
        json={
            "email": email,
            "password": "StrongPassword123!",
            "full_name": "Ama Boateng",
            "role": "contributor",
            "country": "Ghana",
            "city": "Accra",
            "skills": ["Figma"],
        },
    )
    assert reg.status_code in (200, 201), reg.text
    data = reg.json()
    token = data["access_token"]
    user_id = data["user"]["id"]
    headers = {"Authorization": f"Bearer {token}", **ip_header}

    # Upload a plain-text CV and verify parsing + skill preservation
    cv_content = (
        b"Ama Boateng - Self-taught Frontend Developer & Designer\n"
        b"Skills: React, TypeScript, Tailwind CSS\n"
        b"Personal Projects:\n"
        b"MarketHub Ghana: Built a responsive web store for local vendors.\n"
    )
    parse_res = client.post(
        "/api/v1/contributors/resume/parse",
        headers=headers,
        files={"file": ("ama_cv.txt", cv_content, "text/plain")},
    )
    assert parse_res.status_code == 200, parse_res.text
    parsed = parse_res.json()
    assert "React" in parsed["skills"]
    assert parsed["saved"] is True

    # Lookup by user_id must return Ama's real profile with both Figma and React
    prof_res = client.get(f"/api/v1/contributors/{user_id}", headers=headers)
    assert prof_res.status_code == 200, prof_res.text
    profile = prof_res.json()
    assert profile["full_name"] == "Ama Boateng"
    assert profile["resume_filename"] == "ama_cv.txt"
    assert "Figma" in profile["skills"]
    assert "React" in profile["skills"]


def test_cv_upload_rejects_unsupported_extension(client):
    email = f"cvbad_{uuid4().hex[:8]}@example.com"
    ip_header = {"X-Forwarded-For": f"198.51.100.{uuid4().int % 200 + 10}"}
    reg = client.post(
        "/api/v1/auth/register",
        headers=ip_header,
        json={
            "email": email,
            "password": "StrongPassword123!",
            "full_name": "Kofi Test",
            "role": "contributor",
            "country": "Ghana",
        },
    )
    assert reg.status_code in (200, 201), reg.text
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}", **ip_header}

    bad_res = client.post(
        "/api/v1/contributors/resume/parse",
        headers=headers,
        files={"file": ("script.exe", b"MZbinarypayload", "application/octet-stream")},
    )
    assert bad_res.status_code == 400
