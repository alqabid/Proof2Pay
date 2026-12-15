def test_hiring_vacancy_and_application_flow(client):
    # 1. Company or individual posts a job vacancy
    vac_res = client.post(
        "/api/v1/hiring/vacancies",
        json={
            "poster_name": "Kwame Mensah",
            "company_name": "Mensah Ghana Ltd",
            "post_as": "company",
            "title": "Junior Frontend Developer",
            "category": "Technology & Software",
            "employment_type": "Full-time",
            "work_mode": "Remote",
            "location": "Accra, Ghana (Remote)",
            "salary_min": 400,
            "salary_max": 750,
            "currency": "USD",
            "pay_period": "month",
            "summary": "Build mobile-friendly web interfaces for African SMEs.",
            "requirements": ["React & TypeScript", "No prior CV gate required"],
            "responsibilities": ["Ship responsive UI components"],
        },
    )
    assert vac_res.status_code == 201
    vacancy = vac_res.json()
    assert vacancy["title"] == "Junior Frontend Developer"
    assert vacancy["company_name"] == "Mensah Ghana Ltd"

    # 2. Candidate applies to the vacancy
    app_res = client.post(
        f"/api/v1/hiring/vacancies/{vacancy['id']}/apply",
        json={
            "applicant_name": "Amina Wanjiku",
            "applicant_email": "amina@example.ke",
            "applicant_phone": "+254700000000",
            "location": "Nairobi, Kenya",
            "portfolio_or_cv_url": "https://github.com/amina",
            "cover_note": "I built 3 React storefronts and can start immediately.",
        },
    )
    assert app_res.status_code == 201
    application = app_res.json()
    assert application["status"] == "pending"

    # 3. List vacancies shows updated applicant count
    list_res = client.get("/api/v1/hiring/vacancies")
    assert list_res.status_code == 200
    assert any(v["id"] == vacancy["id"] and v["applicant_count"] == 1 for v in list_res.json())

    # 4. Poster reviews and hires the candidate
    apps_res = client.get(f"/api/v1/hiring/vacancies/{vacancy['id']}/applications")
    assert apps_res.status_code == 200
    assert len(apps_res.json()) == 1

    hire_res = client.patch(
        f"/api/v1/hiring/applications/{application['id']}",
        json={"status": "hired"},
    )
    assert hire_res.status_code == 200
    assert hire_res.json()["status"] == "hired"
