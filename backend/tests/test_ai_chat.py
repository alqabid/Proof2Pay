def test_ai_chat_handles_short_greeting(client):
    res = client.post("/api/v1/ai/chat", json={"message": "hi"})
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["intent"] == "greeting"
    assert data["brief"] is None
    assert len(data["suggested_replies"]) >= 2
    assert "\u2014" not in data["reply"]


def test_ai_chat_answers_platform_question(client):
    res = client.post(
        "/api/v1/ai/chat",
        json={"message": "How does Paystack escrow work?"},
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["intent"] == "platform_help"
    assert data["brief"] is None
    assert "\u2014" not in data["reply"]


def test_ai_chat_scopes_campaign_flyer_proportionally(client):
    res = client.post(
        "/api/v1/ai/chat",
        json={"message": "I want a campaign flyer", "country": "Ghana", "currency": "USD"},
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["intent"] == "project_brief"
    assert data["brief"] is not None
    tracks = data["brief"]["project_tracks"]
    assert len(tracks) == 1
    assert "flyer" in tracks[0]["title"].lower()
    assert "rebrand" not in tracks[0]["title"].lower()
    assert tracks[0]["budget_max"] <= 120
    assert tracks[0]["duration_weeks"] == 1
    assert "\u2014" not in data["reply"]


def test_ai_chat_understands_non_tech_translation_work(client):
    res = client.post(
        "/api/v1/ai/chat",
        json={"message": "I need someone to translate a 10-page French business proposal into English"},
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["intent"] == "project_brief"
    assert data["brief"] is not None
    categories = [t["category"] for t in data["brief"]["project_tracks"]]
    assert "Writing & Communication" in categories


def test_ai_chat_answers_business_advice_without_forcing_brief(client):
    res = client.post(
        "/api/v1/ai/chat",
        json={"message": "What should I put on a good campaign flyer?"},
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["intent"] == "business_advice"
    assert data["brief"] is None
    assert "headline" in data["reply"].lower()
    assert "\u2014" not in data["reply"]


def test_ai_chat_handles_off_topic_with_clear_boundary(client):
    res = client.post(
        "/api/v1/ai/chat",
        json={"message": "Who won the football match last night?"},
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["intent"] == "off_topic"
    assert data["brief"] is None
    assert "work" in data["reply"].lower() or "business" in data["reply"].lower()
    assert "\u2014" not in data["reply"]


def test_ai_chat_generates_and_refines_split_business_brief(client):
    first = client.post(
        "/api/v1/ai/chat",
        json={
            "message": "I run a local logistics company and need a logo, website, and delivery tracking system",
            "country": "Ghana",
            "currency": "USD",
        },
    )
    assert first.status_code == 200, first.text
    first_data = first.json()
    assert first_data["intent"] == "project_brief"
    assert first_data["brief"] is not None
    assert len(first_data["brief"]["project_tracks"]) >= 2

    analysis_id = first_data["brief"]["analysis_id"]
    second = client.post(
        "/api/v1/ai/chat",
        json={
            "message": "also add social media marketing and customer ads",
            "country": "Ghana",
            "currency": "USD",
            "current_analysis_id": analysis_id,
            "history": [
                {
                    "role": "user",
                    "content": "I run a local logistics company and need a logo, website, and delivery tracking system",
                },
                {"role": "assistant", "content": first_data["reply"]},
            ],
        },
    )
    assert second.status_code == 200, second.text
    second_data = second.json()
    assert second_data["intent"] == "refinement"
    assert second_data["brief"] is not None
    track_categories = [t["category"] for t in second_data["brief"]["project_tracks"]]
    assert "Digital Marketing" in track_categories


def test_ai_health_endpoint_reports_provider_without_secrets(client):
    res = client.get("/api/v1/ai/health")
    assert res.status_code == 200, res.text
    data = res.json()
    assert "active_provider" in data
    assert "gemini_configured" in data
    assert "gemini_model" in data
    assert "api_key" not in data
    assert "gemini_api_key" not in data


def test_ai_chat_preserves_manual_track_edits_on_budget_refinement(client):
    res = client.post(
        "/api/v1/ai/chat",
        json={
            "message": "change budget to $45",
            "country": "Ghana",
            "currency": "USD",
            "current_tracks": [
                {
                    "track_id": "track-1",
                    "category": "Graphic Design & Creative",
                    "title": "Custom Youth Summit Flyer",
                    "overview": "Bold A5 and WhatsApp flyer for Accra summit.",
                    "services": ["Campaign Flyer Design"],
                    "required_skills": ["Canva", "Flyer Design"],
                    "deliverables": ["PNG & Print PDF"],
                    "budget_min": 30,
                    "budget_max": 80,
                    "duration_weeks": 1,
                    "included": True,
                }
            ],
        },
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["intent"] == "refinement"
    assert data["brief"] is not None
    track = data["brief"]["project_tracks"][0]
    assert track["title"] == "Custom Youth Summit Flyer"
    assert track["budget_max"] <= 45


def test_ai_chat_accepts_multimodal_image_attachment(client):
    tiny_png_b64 = (
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk"
        "+A8AAQUBAScY42YAAAAASUVORK5CYII="
    )
    ok = client.post(
        "/api/v1/ai/chat",
        json={
            "message": "Design a cleaner flyer based on this",
            "attachment": {
                "filename": "old-flyer.png",
                "mime_type": "image/png",
                "data_base64": tiny_png_b64,
            },
        },
    )
    assert ok.status_code == 200, ok.text
    assert ok.json()["brief"] is not None

    bad_mime = client.post(
        "/api/v1/ai/chat",
        json={
            "message": "Review this",
            "attachment": {
                "filename": "bad.html",
                "mime_type": "text/html",
                "data_base64": tiny_png_b64,
            },
        },
    )
    assert bad_mime.status_code == 422


def test_ai_chat_guest_rate_limit_enforced(client):
    from uuid import uuid4

    ip_header = {"X-Forwarded-For": f"198.51.100.{uuid4().int % 200 + 10}"}
    last_status = None
    for _ in range(21):
        res = client.post(
            "/api/v1/ai/chat",
            headers=ip_header,
            json={"message": "hi"},
        )
        last_status = res.status_code
    assert last_status == 429


def test_ai_chat_greets_personal_intro_without_creating_card(client):
    res = client.post("/api/v1/ai/chat", json={"message": "Hey, my name is Kabit"})
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["intent"] == "greeting"
    assert data["brief"] is None
    assert "kabit" in data["reply"].lower()
    assert "\u2014" not in data["reply"]


def test_ai_chat_strips_personal_intro_from_job_card_title(client):
    res = client.post(
        "/api/v1/ai/chat",
        json={
            "message": "Hey, my name is Kabit and I want a campaign flyer for my shop",
            "country": "Ghana",
            "currency": "USD",
        },
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["intent"] == "project_brief"
    assert data["brief"] is not None
    title_low = data["brief"]["project_title"].lower()
    track_title_low = data["brief"]["project_tracks"][0]["title"].lower()
    assert "kabit" not in title_low
    assert "my name" not in title_low
    assert "kabit" not in track_title_low
    assert "flyer" in title_low


def test_ai_chat_handles_vague_business_help_as_discovery(client):
    res = client.post(
        "/api/v1/ai/chat",
        json={"message": "Hey, my name is Kabit and I need help with my business"},
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["intent"] == "discovery"
    assert data["brief"] is None
    assert "kabit" in data["reply"].lower()


def test_ai_sanitize_job_title_guardrail():
    from app.services.ai_client_service import AIClientService

    assert (
        AIClientService._sanitize_job_title(
            "Hey, my name is Kabit", "Custom Business Brief"
        )
        == "Custom Business Brief"
    )
    assert (
        AIClientService._sanitize_job_title(
            "Hi I am Kabit and Campaign Flyer Design", "Custom Business Brief"
        )
        == "Campaign Flyer Design"
    )


def test_ai_health_reports_gemini_diagnostics_without_secrets(client):
    res = client.get("/api/v1/ai/health")
    assert res.status_code == 200, res.text
    data = res.json()
    assert "gemini_last_working_model" in data
    assert "gemini_last_error" in data
    assert "api_key" not in data
    assert "gemini_api_key" not in data
