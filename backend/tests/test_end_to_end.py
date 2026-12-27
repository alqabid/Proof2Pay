def test_health(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_full_proof2pay_lifecycle(client):
    # 1. Register Mr. Mensah (Client) and Kojo (Self-taught Contributor)
    mensah_res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Kwame Mensah",
            "email": "mensah@pastries.gh",
            "password": "StrongPassword123!",
            "role": "client",
            "country": "Ghana",
            "city": "Accra",
            "business_name": "Mensah Artisan Pastries",
        },
    )
    assert mensah_res.status_code == 201
    mensah_token = mensah_res.json()["access_token"]
    mensah_headers = {"Authorization": f"Bearer {mensah_token}"}

    kojo_res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Kojo Boateng",
            "email": "kojo@dev.gh",
            "password": "StrongPassword123!",
            "role": "contributor",
            "country": "Ghana",
            "city": "Kumasi",
        },
    )
    assert kojo_res.status_code == 201
    kojo_token = kojo_res.json()["access_token"]
    kojo_headers = {"Authorization": f"Bearer {kojo_token}"}

    # 1b. Kojo uploads his resume (no formal job history, self-taught + personal projects)
    resume_content = (
        b"Kojo Boateng - Self-Taught Developer\n"
        b"Education: FreeCodeCamp Full Stack Certificate & Self-taught Python\n"
        b"Skills: React, TypeScript, Python, FastAPI, Tailwind CSS, Paystack\n"
        b"Personal Projects:\n"
        b"Accra Market Hub: Built an unpublished prototype web app for local vendors using React and Python.\n"
    )
    resume_res = client.post(
        "/api/v1/contributors/resume/parse",
        headers=kojo_headers,
        files={"file": ("kojo_resume.txt", resume_content, "text/plain")},
        data={"save_to_profile": "true"},
    )
    assert resume_res.status_code == 200
    parsed = resume_res.json()
    assert parsed["saved"] is True
    assert parsed["background_type"] == "self_taught"
    assert "React" in parsed["skills"]
    assert "Python" in parsed["skills"]
    assert len(parsed["qualifications"]) >= 1
    assert len(parsed["portfolio_items"]) >= 1

    # Client can view Kojo's profile including resume & personal projects before assigning work
    contribs_res = client.get("/api/v1/contributors", headers=mensah_headers)
    assert contribs_res.status_code == 200
    kojo_profile = contribs_res.json()[0]
    assert kojo_profile["resume_filename"] == "kojo_resume.txt"
    assert len(kojo_profile["portfolio_items"]) >= 1

    # 2. AI analyzes Mr. Mensah's pastry business request
    ai_res = client.post(
        "/api/v1/ai/generate-project",
        headers=mensah_headers,
        json={
            "description": (
                "I own a pastry business. I want more customers, better branding and a way "
                "for people to order online."
            ),
            "country": "Ghana",
        },
    )
    assert ai_res.status_code == 200
    ai_data = ai_res.json()
    assert ai_data["business_type"] == "Food and Hospitality"
    assert len(ai_data["recommended_services"]) >= 2
    assert ai_data["budget_estimate"]["source_type"] == "indicative_estimate"

    # 3. Client creates & explicitly approves/publishes the project
    proj_res = client.post(
        "/api/v1/projects",
        headers=mensah_headers,
        json={
            "title": ai_data["project_title"],
            "overview": ai_data["project_overview"],
            "problem_statement": ai_data["identified_problem"],
            "recommended_services": [s["service"] for s in ai_data["recommended_services"]],
            "required_skills": ai_data["required_skills"],
            "deliverables": ai_data["suggested_deliverables"],
            "country": "Ghana",
            "budget_min": ai_data["budget_estimate"]["minimum"],
            "budget_max": ai_data["budget_estimate"]["maximum"],
            "ai_generated": True,
        },
    )
    assert proj_res.status_code == 201
    project_id = proj_res.json()["id"]
    assert proj_res.json()["status"] == "draft"

    pub_res = client.post(f"/api/v1/projects/{project_id}/publish", headers=mensah_headers)
    assert pub_res.status_code == 200
    assert pub_res.json()["status"] == "open"
    assert pub_res.json()["client_approved"] is True

    # 4. Kojo discovers and applies
    apply_res = client.post(
        f"/api/v1/projects/{project_id}/apply",
        headers=kojo_headers,
        json={
            "cover_note": "I built a mobile-first bakery ordering portal using React and FastAPI.",
            "proposed_budget": 450,
            "estimated_weeks": 4,
        },
    )
    assert apply_res.status_code == 201
    app_id = apply_res.json()["id"]

    # 5. Client accepts Kojo & initializes idempotent payment
    accept_res = client.patch(
        f"/api/v1/applications/{app_id}",
        headers=mensah_headers,
        json={"status": "accepted"},
    )
    assert accept_res.status_code == 200
    assert accept_res.json()["status"] == "accepted"

    pay_res_1 = client.post(
        "/api/v1/payments/initialize",
        headers=mensah_headers,
        json={
            "project_id": project_id,
            "amount": 450,
            "currency": "USD",
            "provider": "paystack",
            "idempotency_key": "idem-mensah-001",
        },
    )
    assert pay_res_1.status_code == 201
    pay_res_2 = client.post(
        "/api/v1/payments/initialize",
        headers=mensah_headers,
        json={
            "project_id": project_id,
            "amount": 450,
            "currency": "USD",
            "provider": "paystack",
            "idempotency_key": "idem-mensah-001",
        },
    )
    assert pay_res_2.json()["id"] == pay_res_1.json()["id"]

    # 6. Kojo submits deliverables & Mr. Mensah approves -> Verified Proof of Work generated
    sub_res = client.post(
        f"/api/v1/projects/{project_id}/submissions",
        headers=kojo_headers,
        json={
            "summary": "Completed responsive pastry website with online ordering menu.",
            "file_urls": ["https://staging.mensahpastries.gh"],
        },
    )
    assert sub_res.status_code == 201
    sub_id = sub_res.json()["id"]

    rev_res = client.post(
        f"/api/v1/submissions/{sub_id}/review",
        headers=mensah_headers,
        json={
            "decision": "approved",
            "feedback": "Clean design and easy for our customers to order!",
        },
    )
    assert rev_res.status_code == 200
    pow_id = rev_res.json()["proof_of_work_id"]
    assert pow_id is not None

    pow_res = client.get(f"/api/v1/proof-of-work/{pow_id}")
    assert pow_res.status_code == 200
    assert pow_res.json()["verification_status"] == "verified"
    assert pow_res.json()["client_or_organisation"] == "Mensah Artisan Pastries"
    assert pow_res.json()["certificate"] is not None

    cert_num = rev_res.json()["certificate_number"]
    assert cert_num.startswith("P2P-")

    cert_res = client.get(f"/api/v1/certificates/{cert_num}")
    assert cert_res.status_code == 200
    assert cert_res.json()["recipient_name"] == "Kojo Boateng"
    assert cert_res.json()["client_or_organisation"] == "Mensah Artisan Pastries"
