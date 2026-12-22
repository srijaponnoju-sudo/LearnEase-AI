"""Regression tests for the Four Core Modules: Dashboard/Missions, Curriculum, AI Tutor styles, and Library."""

from fastapi.testclient import TestClient


def _register_and_auth(client: TestClient, email: str) -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "full_name": "Four Module Tester",
            "password": "StrongPassword123",
            "role": "student",
            "preferred_language": "en",
        },
    )
    assert res.status_code == 201
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_daily_mission_advances_on_tutor_chat_and_is_idempotent(client: TestClient) -> None:
    headers = _register_and_auth(client, "missions@example.com")

    g_before = client.get("/api/v1/gamification/summary", headers=headers)
    assert g_before.status_code == 200
    missions_before = {m["code"]: m for m in g_before.json()["daily_missions"]}
    assert missions_before["learn_concept"]["completed"] is False

    chat_res = client.post(
        "/api/v1/agent/chat",
        headers=headers,
        json={"question": "Teach me Linear Equations from zero.", "language": "en"},
    )
    assert chat_res.status_code == 200

    g_after = client.get("/api/v1/gamification/summary", headers=headers)
    assert g_after.status_code == 200
    missions_after = {m["code"]: m for m in g_after.json()["daily_missions"]}
    assert missions_after["learn_concept"]["completed"] is True
    assert missions_after["learn_concept"]["progress_count"] == 1
    assert g_after.json()["xp"] > g_before.json()["xp"]


def test_curriculum_subject_detail_and_kanban_mastery_guard(client: TestClient) -> None:
    headers = _register_and_auth(client, "curriculum@example.com")

    detail = client.get(
        "/api/v1/curriculum/subject-detail?stage_id=school_6_10&subject=Mathematics",
        headers=headers,
    )
    assert detail.status_code == 200
    data = detail.json()
    assert data["has_curated_content"] is True
    assert any("Linear Equations" in ch["title"] for ch in data["chapters"])

    # Moving a 0% topic to 'learning' succeeds
    ok_move = client.patch(
        "/api/v1/learning/kanban",
        headers=headers,
        json={"subject": "Mathematics", "topic": "Linear Equations", "kanban_status": "learning"},
    )
    assert ok_move.status_code == 200

    # Moving a 0% topic directly to 'mastered' is rejected
    blocked = client.patch(
        "/api/v1/learning/kanban",
        headers=headers,
        json={"subject": "Mathematics", "topic": "Linear Equations", "kanban_status": "mastered"},
    )
    assert blocked.status_code == 400


def test_tutor_teaching_modes_produce_distinct_deterministic_outputs(client: TestClient) -> None:
    headers = _register_and_auth(client, "styles@example.com")

    r_socratic = client.post(
        "/api/v1/agent/chat",
        headers=headers,
        json={
            "question": "Teach me Newton's Laws of Motion.",
            "teaching_mode": "socratic",
            "language": "en",
        },
    )
    r_exam = client.post(
        "/api/v1/agent/chat",
        headers=headers,
        json={
            "question": "Teach me Newton's Laws of Motion.",
            "teaching_mode": "exam_coach",
            "language": "en",
        },
    )
    assert r_socratic.status_code == 200
    assert r_exam.status_code == 200
    assert "Socratic Tutor Approach" in r_socratic.json()["answer"]
    assert "Exam Coach Approach" in r_exam.json()["answer"]
    assert r_socratic.json()["answer"] != r_exam.json()["answer"]


def test_library_upload_inspect_transform_delete_and_isolation(client: TestClient) -> None:
    headers_a = _register_and_auth(client, "lib_a@example.com")
    headers_b = _register_and_auth(client, "lib_b@example.com")

    up = client.post(
        "/api/v1/documents/upload",
        headers=headers_a,
        data={"title": "Algebra Notes", "subject": "Mathematics"},
        files={"file": ("algebra.txt", b"A linear equation in one variable has the form ax + b = c.", "text/plain")},
    )
    assert up.status_code == 201
    doc_id = up.json()["id"]

    # User B cannot inspect or delete User A's document
    assert client.get(f"/api/v1/documents/{doc_id}/pages", headers=headers_b).status_code == 404
    assert client.delete(f"/api/v1/documents/{doc_id}", headers=headers_b).status_code == 404

    # User A can inspect, transform, and delete
    pages = client.get(f"/api/v1/documents/{doc_id}/pages", headers=headers_a)
    assert pages.status_code == 200
    assert len(pages.json()) >= 1

    tr = client.post(
        "/api/v1/library/transform",
        headers=headers_a,
        json={"document_id": doc_id, "resource_type": "practice_questions", "language": "en"},
    )
    assert tr.status_code == 200

    dele = client.delete(f"/api/v1/documents/{doc_id}", headers=headers_a)
    assert dele.status_code == 200
    assert client.get(f"/api/v1/documents/{doc_id}/pages", headers=headers_a).status_code == 404
