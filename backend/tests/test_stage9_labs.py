"""Tests for Stage 9 Extensions: Coding Lab, Science Lab, and Exam & Career Preparation."""

from fastapi.testclient import TestClient


def _auth_header(client: TestClient, email: str) -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "full_name": "Stage9 Learner",
            "password": "Str0ng!1",
            "role": "student",
            "preferred_language": "en",
        },
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_stage9_coding_lab_safe_execution_and_xp(client: TestClient) -> None:
    headers = _auth_header(client, "st9_code@example.com")

    ch = client.get("/api/v1/labs/coding/challenges", headers=headers)
    assert ch.status_code == 200
    challenges = ch.json()
    assert len(challenges) >= 4
    sum_evens = next(c for c in challenges if c["id"] == "sum_evens")

    # Run valid starter solution -> passes all assertions and awards 15 XP
    r_ok = client.post(
        "/api/v1/labs/coding/run",
        headers=headers,
        json={"challenge_id": "sum_evens", "code": sum_evens["starter_code"]},
    )
    assert r_ok.status_code == 200
    d_ok = r_ok.json()
    assert d_ok["passed_tests"] is True
    assert d_ok["xp_awarded"] == 15

    # Unsafe import is blocked
    r_blk = client.post(
        "/api/v1/labs/coding/run",
        headers=headers,
        json={"challenge_id": "sum_evens", "code": "import os\nprint(os.listdir('.'))"},
    )
    assert r_blk.status_code == 200
    assert r_blk.json()["passed_tests"] is False
    assert r_blk.json()["blocked_reason"]


def test_stage9_science_lab_simulations(client: TestClient) -> None:
    headers = _auth_header(client, "st9_sci@example.com")

    exps = client.get("/api/v1/labs/science/experiments", headers=headers)
    assert exps.status_code == 200
    assert len(exps.json()) == 3

    ohm = client.post(
        "/api/v1/labs/science/simulate",
        headers=headers,
        json={"experiment_id": "ohm_law", "params": {"voltage": 12, "resistance": 4}},
    )
    assert ohm.status_code == 200
    assert ohm.json()["outputs"]["current_amps"] == 3.0
    assert ohm.json()["outputs"]["power_watts"] == 36.0

    newton = client.post(
        "/api/v1/labs/science/simulate",
        headers=headers,
        json={"experiment_id": "newtons_second_law", "params": {"force": 20, "mass": 5}},
    )
    assert newton.status_code == 200
    assert newton.json()["outputs"]["acceleration_ms2"] == 4.0

    photo = client.post(
        "/api/v1/labs/science/simulate",
        headers=headers,
        json={"experiment_id": "photosynthesis_stoichiometry", "params": {"co2_molecules": 6, "h2o_molecules": 6}},
    )
    assert photo.status_code == 200
    assert photo.json()["outputs"]["glucose_molecules"] == 1
    assert photo.json()["outputs"]["oxygen_molecules"] == 6
    assert photo.json()["outputs"]["is_exact_standard_balance"] is True


def test_stage9_exam_and_career_mock_exam(client: TestClient) -> None:
    headers = _auth_header(client, "st9_exam@example.com")

    tracks = client.get("/api/v1/labs/exam-prep/tracks", headers=headers)
    assert tracks.status_code == 200
    assert len(tracks.json()) >= 4

    mock = client.get("/api/v1/labs/exam-prep/mock-exam", params={"track_id": "ssc_cbse_10"}, headers=headers)
    assert mock.status_code == 200
    m_data = mock.json()
    assert m_data["time_limit_minutes"] == 15
    assert len(m_data["questions"]) >= 1
    assert "expected_answer" not in m_data["questions"][0]

    answers = {
        q["question_id"]: (q["options"][0] if q.get("options") else "4")
        for q in m_data["questions"][:2]
    }
    sub = client.post(
        "/api/v1/labs/exam-prep/submit-mock",
        headers=headers,
        json={"track_id": "ssc_cbse_10", "answers": answers},
    )
    assert sub.status_code == 200
    s_data = sub.json()
    assert s_data["total_questions"] == len(answers)
    assert len(s_data["topic_breakdown"]) >= 1
