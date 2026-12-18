"""Tests for authentication, RBAC, teacher consent privacy, onboarding, and data deletion."""

from tests.conftest import register_and_login


def test_register_cannot_escalate_to_admin(client):
    auth = register_and_login(client, "student_esc@example.com", role="admin")
    assert auth["user"]["role"] == "student"

    admin_res = client.get("/api/v1/admin/metrics", headers=auth["headers"])
    assert admin_res.status_code == 403


def test_onboarding_and_accessibility_persistence(client):
    auth = register_and_login(client, "onboard@example.com")
    res = client.put(
        "/api/v1/profile/onboarding",
        headers=auth["headers"],
        json={
            "preferred_language": "te",
            "education_level": "Undergraduate",
            "subject_goal": "Biology & Programming",
            "reading_complexity": "beginner",
            "daily_study_minutes": 45,
            "local_context_preference": "agriculture",
            "larger_fonts": True,
            "high_contrast": True,
            "reduced_motion": True,
        },
    )
    assert res.status_code == 200
    profile = res.json()
    assert profile["preferred_language"] == "te"
    assert profile["onboarding_completed"] is True

    a11y = client.get("/api/v1/accessibility", headers=auth["headers"]).json()
    assert a11y["high_contrast"] is True
    assert a11y["font_scale"] >= 120
    assert a11y["reduced_motion"] is True


def test_teacher_consent_gating(client):
    student = register_and_login(client, "priv_student@example.com", role="student", name="Asha")
    teacher = register_and_login(client, "mentor@example.com", role="teacher", name="Prof Rao")

    # Without consent, teacher sees zero students
    students_before = client.get("/api/v1/teachers/students", headers=teacher["headers"]).json()
    assert all(s["student_id"] != student["user"]["id"] for s in students_before)

    # Grant explicit consent
    consent_res = client.post(
        "/api/v1/teachers/consent",
        headers=student["headers"],
        json={"teacher_id": teacher["user"]["id"], "consented": True},
    )
    assert consent_res.status_code == 200

    students_after = client.get("/api/v1/teachers/students", headers=teacher["headers"]).json()
    assert any(s["student_id"] == student["user"]["id"] for s in students_after)

    # Revoke consent
    client.post(
        "/api/v1/teachers/consent",
        headers=student["headers"],
        json={"teacher_id": teacher["user"]["id"], "consented": False},
    )
    students_revoked = client.get("/api/v1/teachers/students", headers=teacher["headers"]).json()
    assert all(s["student_id"] != student["user"]["id"] for s in students_revoked)


def test_delete_personal_account(client):
    auth = register_and_login(client, "delete_me@example.com")
    del_res = client.delete("/api/v1/users/me", headers=auth["headers"])
    assert del_res.status_code == 200

    me_res = client.get("/api/v1/users/me", headers=auth["headers"])
    assert me_res.status_code == 401
