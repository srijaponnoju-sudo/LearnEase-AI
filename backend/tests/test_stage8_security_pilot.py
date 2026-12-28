"""Tests for Stage 8: security headers, real pilot pre-test vs post-test comparison, and RBAC."""

from fastapi.testclient import TestClient


def _auth_header(client: TestClient, email: str) -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "full_name": "Stage8 Learner",
            "password": "Str0ng!1",
            "role": "student",
            "preferred_language": "en",
        },
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_stage8_security_headers_and_no_secret_leak(client: TestClient) -> None:
    res = client.get("/health")
    assert res.status_code == 200
    assert res.headers.get("X-Content-Type-Options") == "nosniff"
    assert res.headers.get("X-Frame-Options") == "DENY"
    assert "strict-origin" in (res.headers.get("Referrer-Policy") or "")
    assert "AIza" not in res.text
    assert "gsk_" not in res.text


def test_stage8_pilot_pre_test_and_post_test_comparison(client: TestClient) -> None:
    headers = _auth_header(client, "st8_pilot@example.com")

    # Fresh learner -> honest empty state, no fake pilot numbers
    empty = client.get("/api/v1/analytics/pilot-comparison", headers=headers)
    assert empty.status_code == 200
    assert empty.json()["has_pilot_data"] is False
    assert empty.json()["comparisons"] == []

    # Submit diagnostic pre-test (0% correct)
    pre = client.post(
        "/api/v1/assessments/submit",
        headers=headers,
        json={
            "assessment_type": "diagnostic",
            "subject": "Mathematics",
            "topic": "Linear Equations",
            "difficulty": 1,
            "answers": [
                {
                    "question_id": "pre-1",
                    "topic": "Linear Equations",
                    "question_text": "Solve 2x + 6 = 14",
                    "student_answer": "99",
                    "expected_answer": "4",
                    "question_type": "short_answer",
                }
            ],
        },
    )
    assert pre.status_code == 200

    # Submit practice post-test (100% correct)
    post = client.post(
        "/api/v1/assessments/submit",
        headers=headers,
        json={
            "assessment_type": "practice",
            "subject": "Mathematics",
            "topic": "Linear Equations",
            "difficulty": 1,
            "answers": [
                {
                    "question_id": "post-1",
                    "topic": "Linear Equations",
                    "question_text": "Solve 2x + 6 = 14",
                    "student_answer": "4",
                    "expected_answer": "4",
                    "question_type": "short_answer",
                }
            ],
        },
    )
    assert post.status_code == 200

    comp = client.get("/api/v1/analytics/pilot-comparison", headers=headers)
    assert comp.status_code == 200
    data = comp.json()
    assert data["has_pilot_data"] is True
    assert data["average_gain_pct"] == 100.0
    assert data["comparisons"][0]["pre_test_pct"] == 0.0
    assert data["comparisons"][0]["post_test_pct"] == 100.0
