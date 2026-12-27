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


def test_ai_chat_handles_off_topic_and_steers_to_business(client):
    res = client.post(
        "/api/v1/ai/chat",
        json={"message": "tell me a joke"},
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["intent"] == "off_topic"
    assert data["brief"] is None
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
