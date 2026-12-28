"""Tests for Stage 6: Telugu & Hindi tutoring, voice status, accessibility persistence, and offline sync."""

from fastapi.testclient import TestClient


def _auth_header(client: TestClient, email: str) -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "full_name": "Stage6 Learner",
            "password": "Str0ng!1",
            "role": "student",
            "preferred_language": "te",
        },
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_stage6_telugu_and_hindi_tutoring(client: TestClient) -> None:
    headers = _auth_header(client, "st6_lang@example.com")

    te_res = client.post(
        "/api/v1/agent/chat",
        headers=headers,
        json={"question": "కిరణజన్య సంయోగక్రియ (Photosynthesis) వివరించండి", "language": "te"},
    )
    assert te_res.status_code == 200
    te_data = te_res.json()
    assert te_data["language"] == "te"
    assert "Photosynthesis" in te_data["answer"]

    hi_res = client.post(
        "/api/v1/agent/chat",
        headers=headers,
        json={"question": "प्रकाश संश्लेषण (Photosynthesis) समझाएं", "language": "hi"},
    )
    assert hi_res.status_code == 200
    hi_data = hi_res.json()
    assert hi_data["language"] == "hi"
    assert "Photosynthesis" in hi_data["answer"]


def test_stage6_voice_and_accessibility_persistence(client: TestClient) -> None:
    headers = _auth_header(client, "st6_a11y@example.com")

    voice = client.get("/api/v1/agent/voice/status", headers=headers)
    assert voice.status_code == 200
    v_data = voice.json()
    assert "tts_provider" in v_data or "mode" in v_data

    patch = client.patch(
        "/api/v1/accessibility",
        headers=headers,
        json={
            "dark_mode": True,
            "high_contrast": True,
            "larger_fonts": True,
            "font_scale": 130,
            "reduced_motion": True,
            "captions": True,
            "text_to_speech": True,
        },
    )
    assert patch.status_code == 200

    get_a11y = client.get("/api/v1/accessibility", headers=headers)
    assert get_a11y.status_code == 200
    a11y = get_a11y.json()
    assert a11y["dark_mode"] is True
    assert a11y["high_contrast"] is True
    assert a11y["font_scale"] == 130
    assert a11y["reduced_motion"] is True


def test_stage6_offline_packs_and_idempotent_sync(client: TestClient) -> None:
    headers = _auth_header(client, "st6_offline@example.com")

    seed = client.post("/api/v1/documents/demo-seed", headers=headers)
    assert seed.status_code == 200
    doc_id = seed.json()["id"]

    packs_res = client.get("/api/v1/offline/packs", headers=headers)
    assert packs_res.status_code == 200
    packs_data = packs_res.json()
    assert len(packs_data["packs"]) >= 1
    pack = packs_data["packs"][0]
    assert len(pack["offline_quizzes"]) >= 1
    q = pack["offline_quizzes"][0]

    events = [
        {
            "client_event_id": "st6-evt-lesson-1",
            "event_type": "offline_lesson_complete",
            "payload": {"document_id": doc_id, "title": pack["title"]},
        },
        {
            "client_event_id": "st6-evt-quiz-1",
            "event_type": "offline_quiz",
            "payload": {
                "subject": pack["subject"],
                "topic": q["topic"],
                "difficulty": 1,
                "answers": [
                    {
                        "question_id": q["question_id"],
                        "topic": q["topic"],
                        "question_text": q["question_text"],
                        "student_answer": q["expected_answer"],
                        "expected_answer": q["expected_answer"],
                    }
                ],
            },
        },
    ]

    sync1 = client.post("/api/v1/offline/sync", headers=headers, json={"events": events})
    assert sync1.status_code == 200
    assert sync1.json()["applied"] == 2
    assert sync1.json()["duplicates_skipped"] == 0

    # Replay same client_event_ids -> must deduplicate cleanly
    sync2 = client.post("/api/v1/offline/sync", headers=headers, json={"events": events})
    assert sync2.status_code == 200
    assert sync2.json()["applied"] == 0
    assert sync2.json()["duplicates_skipped"] == 2
