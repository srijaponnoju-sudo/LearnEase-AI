"""Critical rehabilitation regression tests verifying curriculum accuracy, subject isolation, session CRUD, and security."""

from tests.conftest import register_and_login


def test_math_student_never_gets_biology_only_and_btech_no_nursery(client):
    math_student = register_and_login(client, "math_only@example.com")
    client.put(
        "/api/v1/profile/onboarding",
        headers=math_student["headers"],
        json={
            "preferred_language": "te",
            "education_level_id": "school_6_10",
            "education_level": "Class 8 (SSC)",
            "board_id": "ssc_state",
            "class_or_year": "Class 8",
            "stream_id": "highschool_general",
            "selected_subjects": ["Mathematics"],
            "subject_goal": "Mathematics",
            "reading_complexity": "beginner",
            "daily_study_minutes": 45,
        },
    )
    seed_math = client.post("/api/v1/documents/demo-seed", headers=math_student["headers"])
    assert seed_math.status_code == 200
    assert seed_math.json()["subject"] == "Mathematics"

    pages = client.get(f"/api/v1/documents/{seed_math.json()['id']}/pages", headers=math_student["headers"]).json()
    combined_text = " ".join(p["cleaned_text"] for p in pages)
    assert "Linear Equations" in combined_text
    assert "Photosynthesis" not in combined_text

    # B.Tech student must not receive Nursery-level questions
    btech = register_and_login(client, "btech_cse_reg@example.com")
    diag = client.get("/api/v1/assessments/diagnostic?stage_id=btech", headers=btech["headers"]).json()
    assert len(diag) >= 2
    assert all("mango" not in q["question_text"].lower() and "square" not in q["question_text"].lower() for q in diag)


def test_subject_isolated_rag_and_persistent_tutor_session_crud(client):
    auth = register_and_login(client, "rag_iso@example.com")
    # Seed both Mathematics and Biology curated lessons
    math_doc = client.post("/api/v1/documents/demo-seed?subject=Mathematics", headers=auth["headers"]).json()
    bio_doc = client.post("/api/v1/documents/demo-seed?subject=Biology", headers=auth["headers"]).json()
    assert math_doc["subject"] == "Mathematics"
    assert bio_doc["subject"] == "Biology"

    # Ask Mathematics-scoped question -> retrieves Mathematics only, never Biology
    ask_math = client.post(
        "/api/v1/tutor/ask",
        headers=auth["headers"],
        json={
            "subject": "Mathematics",
            "question": "How do you solve linear equation 3x + 7 = 22?",
            "language": "en",
            "teaching_mode": "patient",
        },
    )
    assert ask_math.status_code == 200
    mbody = ask_math.json()
    assert mbody["abstained"] is False
    assert all(c["document_id"] == math_doc["id"] for c in mbody["citations"])

    sid = mbody["session_id"]
    mid = mbody["message_id"]

    # Rename session, rate message, verify persisted session list, clear & delete
    ren = client.patch(f"/api/v1/tutor/sessions/{sid}", headers=auth["headers"], json={"title": "Algebra Practice"})
    assert ren.status_code == 200
    assert ren.json()["title"] == "Algebra Practice"

    fb = client.post(f"/api/v1/tutor/messages/{mid}/feedback", headers=auth["headers"], json={"helpful": 1})
    assert fb.status_code == 200
    assert fb.json()["helpful_feedback"] == 1

    sessions = client.get("/api/v1/tutor/sessions", headers=auth["headers"]).json()
    assert any(s["id"] == sid and s["title"] == "Algebra Practice" and len(s["messages"]) == 2 for s in sessions)

    clr = client.delete(f"/api/v1/tutor/sessions/{sid}/messages", headers=auth["headers"])
    assert clr.status_code == 200

    dlt = client.delete(f"/api/v1/tutor/sessions/{sid}", headers=auth["headers"])
    assert dlt.status_code == 200
    sessions_after = client.get("/api/v1/tutor/sessions", headers=auth["headers"]).json()
    assert all(s["id"] != sid for s in sessions_after)


def test_multi_format_practice_bank_no_duplicates_and_document_retry(client):
    auth = register_and_login(client, "assess_types@example.com")
    bank = client.get("/api/v1/assessments/practice-bank?subject=Mathematics", headers=auth["headers"]).json()
    qids = [q["question_id"] for q in bank]
    assert len(qids) == len(set(qids))
    assert any(q["question_type"] == "numerical" for q in bank)

    doc = client.post("/api/v1/documents/demo-seed?subject=Physics", headers=auth["headers"]).json()
    retry = client.post(f"/api/v1/documents/{doc['id']}/retry", headers=auth["headers"])
    assert retry.status_code == 200
    assert retry.json()["processing_status"] == "indexed"
