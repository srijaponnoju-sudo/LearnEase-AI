"""Tests for the 28-game modular engine, puzzle generator, gamification, and idempotent offline sync."""

from tests.conftest import register_and_login


def test_28_games_catalogue_and_submission(client):
    auth = register_and_login(client, "gamer@example.com")

    catalogue = client.get("/api/v1/games/catalogue", headers=auth["headers"]).json()
    assert len(catalogue) == 28

    challenge = client.get("/api/v1/games/code_detective/challenge", headers=auth["headers"]).json()
    assert challenge["game"]["id"] == "code_detective"
    assert len(challenge["items"]) >= 1

    puzzle = client.post("/api/v1/games/puzzle-generate?topic=Photosynthesis", headers=auth["headers"]).json()
    assert puzzle["validated_single_answer"] is True
    assert puzzle["answer"]

    sub = client.post(
        "/api/v1/games/submit",
        headers=auth["headers"],
        json={
            "game_id": "code_detective",
            "topic": "Recursion",
            "difficulty": "beginner",
            "score": 90,
            "max_score": 100,
            "attempts": 1,
            "hints_used": 0,
            "completed": True,
        },
    )
    assert sub.status_code == 200
    assert sub.json()["xp_awarded"] > 0


def test_offline_sync_idempotency_prevents_double_xp(client):
    auth = register_and_login(client, "offline_sync@example.com")
    client.post("/api/v1/documents/demo-seed", headers=auth["headers"])

    packs = client.get("/api/v1/offline/packs", headers=auth["headers"]).json()
    assert len(packs["packs"]) >= 1

    batch = {
        "events": [
            {
                "client_event_id": "evt-offline-quiz-001",
                "event_type": "offline_quiz",
                "payload": {
                    "subject": "Physics",
                    "topic": "Ohm's Law",
                    "difficulty": 2,
                    "answers": [
                        {
                            "question_id": "diag-phy-1",
                            "topic": "Ohm's Law",
                            "question_text": "Current at 12V and 4 ohms?",
                            "student_answer": "3 A",
                            "expected_answer": "3 A",
                            "source_page": 2,
                        }
                    ],
                },
            },
            {
                "client_event_id": "evt-offline-lesson-001",
                "event_type": "offline_lesson_complete",
                "payload": {"title": "Sample Foundation Textbook"},
            },
        ]
    }

    first = client.post("/api/v1/offline/sync", headers=auth["headers"], json=batch).json()
    assert first["applied"] == 2
    assert first["duplicates_skipped"] == 0

    xp_after_first = client.get("/api/v1/gamification/summary", headers=auth["headers"]).json()["xp"]

    # Replay exact same events — must skip duplicates and grant 0 extra XP
    second = client.post("/api/v1/offline/sync", headers=auth["headers"], json=batch).json()
    assert second["applied"] == 0
    assert second["duplicates_skipped"] == 2

    xp_after_second = client.get("/api/v1/gamification/summary", headers=auth["headers"]).json()["xp"]
    assert xp_after_second == xp_after_first
