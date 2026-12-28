"""Tests for Stage 5: FSRS spaced revision, mastery tracking, daily plan, dashboard, and analytics."""

from fastapi.testclient import TestClient

from app.services.fsrs_service import compute_retrievability, schedule_fsrs_review


def _auth_header(client: TestClient, email: str) -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "full_name": "Stage5 Learner",
            "password": "Str0ng!1",
            "role": "student",
            "preferred_language": "en",
        },
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_fsrs_forgetting_curve_and_intervals() -> None:
    r0 = compute_retrievability(0.0, 5.0)
    r5 = compute_retrievability(5.0, 5.0)
    r20 = compute_retrievability(20.0, 5.0)
    assert r0 == 1.0
    assert abs(r5 - 0.9) < 0.01
    assert r20 < r5

    again = schedule_fsrs_review(current_stability=6.0, current_difficulty=5.0, elapsed_days=3.0, rating=1)
    hard = schedule_fsrs_review(current_stability=6.0, current_difficulty=5.0, elapsed_days=3.0, rating=2)
    good = schedule_fsrs_review(current_stability=6.0, current_difficulty=5.0, elapsed_days=3.0, rating=3)
    easy = schedule_fsrs_review(current_stability=6.0, current_difficulty=5.0, elapsed_days=3.0, rating=4)

    assert again["interval_days"] == 1
    assert float(again["stability_days"]) < 6.0  # type: ignore[arg-type]
    assert int(hard["interval_days"]) <= int(good["interval_days"]) <= int(easy["interval_days"])  # type: ignore[arg-type]


def test_stage5_revision_review_daily_plan_dashboard_analytics(client: TestClient) -> None:
    headers = _auth_header(client, "st5_fsrs@example.com")

    # 1. Submit an assessment so TopicMastery exists
    q_res = client.get("/api/v1/assessments/diagnostic", params={"subject": "Mathematics"}, headers=headers)
    assert q_res.status_code == 200
    questions = q_res.json()
    assert len(questions) >= 1
    q = questions[0]
    ans = q["options"][0] if q.get("options") else "4"
    sub = client.post(
        "/api/v1/assessments/submit",
        headers=headers,
        json={
            "assessment_type": "diagnostic",
            "subject": q["subject"],
            "topic": q["topic"],
            "difficulty": q.get("difficulty", 1),
            "answers": [
                {
                    "question_id": q["question_id"],
                    "topic": q["topic"],
                    "question_text": q["question_text"],
                    "student_answer": ans,
                    "expected_answer": ans,
                    "question_type": q.get("question_type", "mcq"),
                }
            ],
        },
    )
    assert sub.status_code == 200

    # 2. Submit an FSRS review (Easy=4)
    rev = client.post(
        "/api/v1/revision/review",
        headers=headers,
        json={"topic": q["topic"], "subject": q["subject"], "rating": 4},
    )
    assert rev.status_code == 200
    rev_data = rev.json()
    assert rev_data["rating"] == 4
    assert rev_data["interval_days"] >= 1
    assert rev_data["stability_days"] >= 1.0

    # 3. Check /revision/due includes FSRS fields
    due = client.get("/api/v1/revision/due", headers=headers)
    assert due.status_code == 200
    due_items = due.json()
    assert any(item["topic"] == q["topic"] and "retrievability_pct" in item and "stability_days" in item for item in due_items)

    # 4. Generate & complete daily study plan task
    gen = client.post("/api/v1/learning/study-plan/generate", headers=headers, json={"subject": "All", "daily_minutes": 30})
    assert gen.status_code == 200
    plan = client.get("/api/v1/learning/study-plan", headers=headers).json()
    assert len(plan) >= 1
    comp = client.patch(f"/api/v1/learning/study-plan/{plan[0]['id']}/complete", headers=headers)
    assert comp.status_code == 200

    # 5. Dashboard & Analytics endpoints reflect real persisted activity
    recs = client.get("/api/v1/recommendations", headers=headers)
    assert recs.status_code == 200
    gami = client.get("/api/v1/gamification/summary", headers=headers)
    assert gami.status_code == 200
    analytics = client.get("/api/v1/analytics/overview", headers=headers)
    assert analytics.status_code == 200
    assert analytics.json()["summary"]["assessments_completed"] >= 1
