"""Tests for Stage 4 Guided Learning Loop: diagnose, teach, ask back, hint, simpler, example, quiz, unlock next."""

from fastapi.testclient import TestClient


def _auth_header(client: TestClient, email: str) -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "full_name": "Stage4 Learner",
            "password": "Str0ng!1",
            "role": "student",
            "preferred_language": "en",
        },
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_guided_learning_loop_and_unlock_next(client: TestClient) -> None:
    headers = _auth_header(client, "st4_guided@example.com")

    # 1. Initial guided state for Photosynthesis -> locked next topic (Cellular Respiration)
    gs0 = client.get(
        "/api/v1/learning/guided-state",
        params={"topic": "Photosynthesis", "subject": "Biology"},
        headers=headers,
    )
    assert gs0.status_code == 200
    d0 = gs0.json()
    assert d0["topic"] == "Photosynthesis"
    assert d0["unlocked_next"] is False
    assert "Cellular Respiration" in d0["next_topics"]
    assert len(d0["steps"]) == 8

    # 2. Teach + Hint + Simpler + Worked Example via AI Tutor
    for q, hint in [
        ("Teach me Photosynthesis step by step", "lesson"),
        ("Give me a helpful hint for Photosynthesis", "simpler"),
        ("Explain Photosynthesis in simpler everyday words", "simpler"),
        ("Show a worked example of Photosynthesis", "example"),
    ]:
        r = client.post("/api/v1/agent/chat", headers=headers, json={"question": q, "action_hint": hint})
        assert r.status_code == 200

    # 3. Ask Back (Teach-Back) with strong explanation -> unlocks next topic
    tb = client.post(
        "/api/v1/learning/teach-back",
        headers=headers,
        json={
            "topic": "Photosynthesis",
            "language": "en",
            "prompt_question": "Explain Photosynthesis in your own words",
            "learner_explanation": (
                "Photosynthesis is how green plants use sunlight, carbon dioxide, and water inside chlorophyll "
                "to produce glucose and release oxygen."
            ),
        },
    )
    assert tb.status_code == 200
    assert tb.json()["overall_score"] >= 0.6

    gs1 = client.get(
        "/api/v1/learning/guided-state",
        params={"topic": "Photosynthesis", "subject": "Biology"},
        headers=headers,
    )
    assert gs1.status_code == 200
    d1 = gs1.json()
    assert d1["teach_back_count"] >= 1
    assert d1["unlocked_next"] is True
    assert any(s["id"] == "unlock_next" and s["done"] is True for s in d1["steps"])
