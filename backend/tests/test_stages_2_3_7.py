"""Tests for Stage 2 dynamic syllabus builder, Stage 3 tutor report, and Stage 7 opt-in leaderboard."""

from fastapi.testclient import TestClient


def _reg(client: TestClient, email: str, role: str = "student") -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "full_name": f"{role.title()} User",
            "password": "StrongPassword123",
            "role": role,
            "preferred_language": "en",
        },
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_dynamic_course_draft_and_approve_flow(client: TestClient) -> None:
    student_h = _reg(client, "st_stage2@example.com", "student")
    teacher_h = _reg(client, "tc_stage2@example.com", "teacher")

    # Students cannot create courses
    denied = client.post(
        "/api/v1/curriculum/courses",
        headers=student_h,
        json={
            "stage_id": "btech",
            "subject": "Robotics",
            "chapter_title": "Ch 1",
            "concept_title": "Kinematics",
            "lesson_content": "Forward kinematics maps joint angles to end-effector pose.",
        },
    )
    assert denied.status_code == 403

    # Teacher drafts a new course
    draft = client.post(
        "/api/v1/curriculum/courses",
        headers=teacher_h,
        json={
            "stage_id": "btech",
            "subject": "Robotics",
            "chapter_title": "Ch 1",
            "concept_title": "Kinematics",
            "prerequisites": ["Trigonometry"],
            "learning_objective": "Compute 2D planar arm position.",
            "lesson_content": "Forward kinematics maps joint angles to end-effector pose.",
        },
    )
    assert draft.status_code == 201
    cid = draft.json()["id"]

    # Student does NOT see unapproved drafts
    before = client.get("/api/v1/curriculum/subject-detail?stage_id=btech&subject=Robotics", headers=student_h)
    assert before.status_code == 200
    assert before.json()["has_curated_content"] is False

    # Teacher approves
    app_res = client.patch(f"/api/v1/curriculum/courses/{cid}/approve", headers=teacher_h)
    assert app_res.status_code == 200
    assert app_res.json()["status"] == "approved"

    # Student now sees approved course without changing code
    after = client.get("/api/v1/curriculum/subject-detail?stage_id=btech&subject=Robotics", headers=student_h)
    assert after.status_code == 200
    assert after.json()["has_curated_content"] is True
    assert any("Kinematics" in ch["title"] for ch in after.json()["chapters"])


def test_tutor_report_and_opt_in_leaderboard(client: TestClient) -> None:
    h = _reg(client, "lb_user@example.com", "student")

    # Stage 3: Report tutor answer
    rep = client.post(
        "/api/v1/content/report",
        headers=h,
        json={"resource_type": "tutor_message", "resource_id": 1, "reason": "Check Telugu phrasing."},
    )
    assert rep.status_code == 200
    assert rep.json()["status"] == "open"

    # Stage 7: Opt-in leaderboard with nickname only
    lb0 = client.get("/api/v1/gamification/leaderboard", headers=h)
    assert lb0.status_code == 200
    assert lb0.json()["opted_in"] is False

    opt = client.patch(
        "/api/v1/gamification/leaderboard-opt-in",
        headers=h,
        json={"opt_in": True, "nickname": "StarLearner"},
    )
    assert opt.status_code == 200
    assert opt.json()["opted_in"] is True

    lb1 = client.get("/api/v1/gamification/leaderboard", headers=h)
    assert lb1.status_code == 200
    assert any(e["nickname"] == "StarLearner" for e in lb1.json()["entries"])
    assert all("@" not in e["nickname"] for e in lb1.json()["entries"])
