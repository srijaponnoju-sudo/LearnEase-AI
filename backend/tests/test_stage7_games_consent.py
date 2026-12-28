"""Tests for Stage 7: games, goals, opt-in leaderboard, and consent-gated teacher & parent views."""

from fastapi.testclient import TestClient


def _reg(client: TestClient, email: str, role: str, name: str) -> tuple[dict, int]:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "full_name": name,
            "password": "Str0ng!1",
            "role": role,
            "preferred_language": "en",
        },
    )
    assert res.status_code == 201
    data = res.json()
    return {"Authorization": f"Bearer {data['access_token']}"}, data["user"]["id"]


def test_stage7_games_missions_and_opt_in_leaderboard(client: TestClient) -> None:
    h_a, _ = _reg(client, "st7_a@example.com", "student", "Learner Alpha")
    h_b, _ = _reg(client, "st7_b@example.com", "student", "Learner Beta")

    cat = client.get("/api/v1/games/catalogue", headers=h_a)
    assert cat.status_code == 200
    assert len(cat.json()) >= 1

    sub = client.post(
        "/api/v1/games/submit",
        headers=h_a,
        json={
            "game_id": "quiz_arena",
            "topic": "Linear Equations",
            "difficulty": "beginner",
            "score": 80,
            "max_score": 100,
            "attempts": 1,
            "hints_used": 0,
            "completed": True,
        },
    )
    assert sub.status_code == 200

    # Opt-in only shows opted-in nicknames
    opt = client.patch(
        "/api/v1/gamification/leaderboard-opt-in",
        headers=h_a,
        json={"opt_in": True, "nickname": "MathStar"},
    )
    assert opt.status_code == 200
    lb = client.get("/api/v1/gamification/leaderboard", headers=h_b).json()
    nicknames = [e["nickname"] for e in lb["entries"]]
    assert "MathStar" in nicknames
    assert "Learner Beta" not in nicknames


def test_stage7_parent_and_teacher_views_require_student_consent(client: TestClient) -> None:
    h_student, student_id = _reg(client, "st7_child@example.com", "student", "Student Child")
    h_teacher, teacher_id = _reg(client, "st7_teacher@example.com", "teacher", "Mentor Teacher")
    h_parent, parent_id = _reg(client, "st7_parent@example.com", "parent", "Guardian Parent")

    # Directory lists both teacher and parent
    dir_res = client.get("/api/v1/teachers/directory", headers=h_student)
    assert dir_res.status_code == 200
    ids_roles = {d["id"]: d["role"] for d in dir_res.json()}
    assert ids_roles.get(teacher_id) == "teacher"
    assert ids_roles.get(parent_id) == "parent"

    # Without consent, neither teacher nor parent sees the student
    assert all(s["student_id"] != student_id for s in client.get("/api/v1/teachers/students", headers=h_parent).json())
    assert all(s["student_id"] != student_id for s in client.get("/api/v1/teachers/students", headers=h_teacher).json())

    # Student grants consent to parent only
    c1 = client.post(
        "/api/v1/teachers/consent",
        headers=h_student,
        json={"teacher_id": parent_id, "consented": True},
    )
    assert c1.status_code == 200
    assert any(s["student_id"] == student_id for s in client.get("/api/v1/teachers/students", headers=h_parent).json())
    assert all(s["student_id"] != student_id for s in client.get("/api/v1/teachers/students", headers=h_teacher).json())

    # Student revokes parent consent -> parent immediately loses visibility
    c2 = client.post(
        "/api/v1/teachers/consent",
        headers=h_student,
        json={"teacher_id": parent_id, "consented": False},
    )
    assert c2.status_code == 200
    assert all(s["student_id"] != student_id for s in client.get("/api/v1/teachers/students", headers=h_parent).json())
