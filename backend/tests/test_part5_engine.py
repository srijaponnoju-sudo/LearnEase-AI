"""Part 5 regression tests: expanded curriculum, misconceptions, multilingual teaching, and roadmap."""

from fastapi.testclient import TestClient


def _auth(client: TestClient, email: str, lang: str = "en") -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "full_name": "Part5 Learner",
            "password": "StrongPassword123",
            "role": "student",
            "preferred_language": lang,
        },
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_expanded_curriculum_content_and_objectives(client: TestClient) -> None:
    headers = _auth(client, "p5_curr@example.com")
    for stage, subj, expected_title in [
        ("btech", "Programming", "Java Arrays"),
        ("school_6_10", "English Grammar", "English Grammar"),
        ("intermediate", "General Aptitude & Reasoning", "Quantitative Aptitude"),
        ("btech", "Data Science & AI", "Machine Learning"),
    ]:
        res = client.get(f"/api/v1/curriculum/subject-detail?stage_id={stage}&subject={subj}", headers=headers)
        assert res.status_code == 200
        body = res.json()
        assert body["has_curated_content"] is True
        assert any(expected_title in ch["title"] for ch in body["chapters"])
        assert len(body["chapters"][0]["prerequisites"]) >= 1
        assert len(body["chapters"][0]["common_misconceptions"]) >= 1


def test_misconception_detection_across_domains(client: TestClient) -> None:
    headers = _auth(client, "p5_misc@example.com")
    res = client.post(
        "/api/v1/assessments/submit",
        headers=headers,
        json={
            "subject": "Programming",
            "topic": "Java Arrays",
            "time_spent_seconds": 30,
            "answers": [
                {
                    "question_id": "prog-java-arr-1",
                    "topic": "Java Arrays",
                    "question_text": "Given int[] nums = {10, 20, 30, 40}; what is nums[2]?",
                    "student_answer": "20",
                    "expected_answer": "30",
                    "difficulty": 1,
                }
            ],
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["mistakes_detected"][0]["category"] == "off_by_one_indexing"
    assert "zero-indexed" in data["mistakes_detected"][0]["correct_explanation"].lower()


def test_multilingual_scenarios_preserve_syntax_and_language(client: TestClient) -> None:
    headers = _auth(client, "p5_multi@example.com", lang="te")

    scenarios = [
        ("Explain Newton's laws in Telugu.", "te", "తెలుగు"),
        ("Teach Java arrays from zero in English.", "en", "Java Arrays"),
        ("Explain recursion using a simple Telugu example.", "te", "Recursion"),
        ("Teach English grammar to a beginner.", "en", "English Grammar"),
        ("Explain atomic structure in Hindi.", "hi", "हिन्दी"),
        ("Explain Data Structures in simple English.", "en", "Data Structures"),
    ]
    for prompt, lang, expected_substr in scenarios:
        r = client.post(
            "/api/v1/agent/chat",
            headers=headers,
            json={"question": prompt, "language": lang},
        )
        assert r.status_code == 200
        body = r.json()
        assert body["language"] == lang
        assert expected_substr.lower() in body["answer"].lower()


def test_personalized_roadmap_generation_and_persistence(client: TestClient) -> None:
    headers = _auth(client, "p5_road@example.com")
    res = client.post(
        "/api/v1/learning/roadmap",
        headers=headers,
        json={
            "target_goal": "Master Java Arrays for B.Tech",
            "target_subject": "Programming",
            "current_level": "start_from_zero",
            "preferred_language": "te",
            "daily_minutes": 45,
            "target_weeks": 4,
        },
    )
    assert res.status_code == 200
    rm = res.json()
    assert len(rm["milestones"]) == 3
    assert len(rm["daily_activities"]) >= 1

    # Verify StudyPlanTask rows actually persisted
    plan = client.get("/api/v1/learning/study-plan", headers=headers)
    assert plan.status_code == 200
    assert len(plan.json()) >= 1
