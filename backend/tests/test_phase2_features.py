def test_storage_kyc_escrow_and_workspace_flows(client):
    # 1. File upload endpoint
    upload_res = client.post(
        "/api/v1/storage/upload",
        data={"folder": "cvs"},
        files={"file": ("resume.pdf", b"%PDF-1.4 sample cv", "application/pdf")},
    )
    assert upload_res.status_code == 201
    assert upload_res.json()["url"].startswith("/uploads/cvs/")

    # 2. Register client & submit KYC
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Kofi Mensah",
            "email": "kofi.phase2@example.com",
            "password": "Password123!",
            "role": "client",
            "country": "Ghana",
            "city": "Accra",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    kyc_res = client.post(
        "/api/v1/users/me/kyc",
        headers=headers,
        data={
            "country": "Ghana",
            "id_type": "Ghana Card",
            "id_number": "GHA-123456789-0",
            "provider": "smile_id",
        },
    )
    assert kyc_res.status_code == 200
    assert kyc_res.json()["kyc_status"] == "verified"

    # 3. Create project, inspect workspace, initialize & release escrow payment
    proj = client.post(
        "/api/v1/projects",
        headers=headers,
        json={
            "title": "Accra Bakery E-Commerce",
            "overview": "Build an online pastry ordering storefront with MoMo checkout.",
            "category": "Technology & Software",
            "recommended_services": ["Web App"],
            "required_skills": ["React", "FastAPI"],
            "deliverables": ["Storefront", "Admin Portal"],
            "country": "Ghana",
            "currency": "GHS",
            "budget_min": 2500,
            "budget_max": 4000,
            "duration_weeks": 4,
            "ai_generated": False,
        },
    )
    assert proj.status_code == 201
    project_id = proj.json()["id"]

    ws = client.get(f"/api/v1/projects/{project_id}/workspace", headers=headers)
    assert ws.status_code == 200
    assert ws.json()["project"]["id"] == project_id

    pay = client.post(
        "/api/v1/payments/initialize",
        headers=headers,
        json={
            "project_id": project_id,
            "amount": 2500,
            "currency": "GHS",
            "provider": "paystack",
            "idempotency_key": "idem-phase2-0001",
        },
    )
    assert pay.status_code == 201
    payment_id = pay.json()["id"]

    listed = client.get("/api/v1/payments", headers=headers)
    assert listed.status_code == 200
    assert any(p["id"] == payment_id for p in listed.json())

    rel = client.post(
        f"/api/v1/payments/{payment_id}/release?payout_channel=momo",
        headers=headers,
    )
    assert rel.status_code == 200
    assert rel.json()["escrow_status"] == "released"
