"""Tests for Part 1: Universal Learner Foundation, Two-Path Onboarding, and Profile Isolation."""

from tests.conftest import register_and_login


def test_registration_without_academic_information(client):
    auth = register_and_login(client, "no_acad_reg@example.com", name="Kavya")
    prof = client.get("/api/v1/profile", headers=auth["headers"])
    assert prof.status_code == 200
    body = prof.json()
    assert body["preferred_name"] == "Kavya"
    assert body["education_level_id"] is None
    assert body["education_level"] is None
    assert body["board_id"] is None
    assert body["stream_id"] is None
    assert body["selected_subjects"] == []
    assert body["onboarding_completed"] is False


def test_onboarding_with_only_language_and_learning_goal_and_skip_all(client):
    # Path A with only language & goal (zero academic details)
    u1 = register_and_login(client, "quickstart_goal@example.com", name="Ravi")
    res1 = client.put(
        "/api/v1/profile/onboarding",
        headers=u1["headers"],
        json={
            "preferred_language": "en",
            "subject_goal": "Learn Python programming from scratch",
            "onboarding_path": "quick_start",
            "diagnostic_skipped": True,
        },
    )
    assert res1.status_code == 200, res1.text
    p1 = res1.json()
    assert p1["preferred_language"] == "en"
    assert p1["subject_goal"] == "Learn Python programming from scratch"
    assert p1["education_level_id"] is None
    assert p1["education_level"] is None
    assert p1["onboarding_path"] == "quick_start"
    assert p1["diagnostic_skipped"] is True
    assert p1["onboarding_completed"] is True

    # Skip all optional questions completely ({})
    u2 = register_and_login(client, "quickstart_skip@example.com", name="Meena")
    res2 = client.put("/api/v1/profile/onboarding", headers=u2["headers"], json={})
    assert res2.status_code == 200
    p2 = res2.json()
    assert p2["onboarding_completed"] is True
    assert p2["education_level"] is None
    assert p2["subject_goal"] == "General Learning"


def test_onboarding_with_complete_academic_information(client):
    auth = register_and_login(client, "complete_acad@example.com", name="Sai")
    res = client.put(
        "/api/v1/profile/onboarding",
        headers=auth["headers"],
        json={
            "preferred_name": "Sai Kiran",
            "preferred_language": "te",
            "additional_languages": ["en", "hi"],
            "learner_identity": "undergraduate",
            "education_level_id": "btech",
            "education_level": "B.Tech (Year 2)",
            "board_id": "jntuh",
            "class_or_year": "Year 2",
            "stream_id": "btech_cse",
            "selected_subjects": ["Data Structures & Algorithms", "Database Management Systems"],
            "subject_goal": "Master DSA and DBMS",
            "topics_of_interest": ["Recursion", "Normalization"],
            "short_term_goal": "Solve 20 tree & stack problems",
            "long_term_goal": "Prepare for software internships",
            "existing_knowledge": "Know basic C and loops",
            "reading_complexity": "intermediate",
            "learning_pace": "intensive",
            "knowledge_level": "start_from_zero",
            "teaching_preferences": ["step_by_step", "practical_examples"],
            "daily_study_minutes": 90,
            "local_context_preference": "local_tech",
            "onboarding_path": "personalised",
            "diagnostic_skipped": False,
        },
    )
    assert res.status_code == 200, res.text
    p = res.json()
    assert p["preferred_name"] == "Sai Kiran"
    assert p["learner_identity"] == "undergraduate"
    assert p["education_level_id"] == "btech"
    assert p["stream_id"] == "btech_cse"
    assert p["knowledge_level"] == "start_from_zero"
    assert p["learning_pace"] == "intensive"
    assert "step_by_step" in p["teaching_preferences"]
    assert p["short_term_goal"] == "Solve 20 tree & stack problems"
    assert p["long_term_goal"] == "Prepare for software internships"
    assert p["existing_knowledge"] == "Know basic C and loops"
    assert p["onboarding_completed"] is True


def test_self_directed_learner_profile_diagnostic_and_sample_matching(client):
    auth = register_and_login(client, "self_directed@example.com", name="Ananya")
    onb = client.put(
        "/api/v1/profile/onboarding",
        headers=auth["headers"],
        json={
            "preferred_language": "en",
            "learner_identity": "self_directed",
            "knowledge_level": "start_from_zero",
            "learning_pace": "relaxed",
            "teaching_preferences": ["visual_explanations", "simple_explanations"],
            "topics_of_interest": ["Python programming"],
            "subject_goal": "Learn Python programming",
            "onboarding_path": "personalised",
            "diagnostic_skipped": True,
        },
    )
    assert onb.status_code == 200
    body = onb.json()
    assert body["learner_identity"] == "self_directed"
    assert body["preferred_teaching_mode"] == "visual"
    assert body["diagnostic_skipped"] is True
    assert body["diagnostic_score"] is None

    # Optional diagnostic endpoint must work gracefully with no academic level set
    diag = client.get("/api/v1/assessments/diagnostic", headers=auth["headers"])
    assert diag.status_code == 200
    assert len(diag.json()) >= 1
    assert all(q["subject"] != "Numbers, Shapes & Counting" for q in diag.json())

    # Starter sample respects Python / CS interest instead of Biology-only fallback
    seed = client.post("/api/v1/documents/demo-seed", headers=auth["headers"])
    assert seed.status_code == 200
    assert seed.json()["subject"] == "Computer Science"


def test_updating_learning_preferences_and_existing_compatibility(client):
    # Legacy-style onboarding payload without any new fields must continue working
    auth = register_and_login(client, "legacy_compat@example.com", name="Lakshmi")
    legacy_res = client.put(
        "/api/v1/profile/onboarding",
        headers=auth["headers"],
        json={
            "preferred_language": "te",
            "education_level": "Undergraduate",
            "subject_goal": "Physics",
            "reading_complexity": "beginner",
            "daily_study_minutes": 30,
        },
    )
    assert legacy_res.status_code == 200
    assert legacy_res.json()["onboarding_completed"] is True

    # Partial preference patch updates chosen fields and allows clearing academic info cleanly
    patch_res = client.patch(
        "/api/v1/profile/preferences",
        headers=auth["headers"],
        json={
            "learner_identity": "working_professional",
            "knowledge_level": "assess_my_level",
            "learning_pace": "relaxed",
            "teaching_preferences": ["question_based", "practical_examples"],
            "education_level": None,
            "education_level_id": None,
            "short_term_goal": "Review foundational calculus",
        },
    )
    assert patch_res.status_code == 200, patch_res.text
    updated = patch_res.json()
    assert updated["preferred_language"] == "te"  # Preserved
    assert updated["subject_goal"] == "Physics"  # Preserved
    assert updated["learner_identity"] == "working_professional"
    assert updated["knowledge_level"] == "assess_my_level"
    assert updated["learning_pace"] == "relaxed"
    assert updated["preferred_teaching_mode"] == "socratic"
    assert updated["education_level"] is None
    assert updated["education_level_id"] is None
    assert updated["short_term_goal"] == "Review foundational calculus"


def test_skipping_diagnostic_and_authenticated_profile_ownership(client):
    # Unauthenticated profile access must fail
    assert client.get("/api/v1/profile").status_code == 401
    assert client.patch("/api/v1/profile/preferences", json={"learning_pace": "relaxed"}).status_code == 401

    user_a = register_and_login(client, "owner_a@example.com", name="User A")
    user_b = register_and_login(client, "owner_b@example.com", name="User B")

    client.put(
        "/api/v1/profile/onboarding",
        headers=user_a["headers"],
        json={
            "preferred_language": "hi",
            "subject_goal": "Competitive Aptitude",
            "learner_identity": "competitive_exam",
            "knowledge_level": "start_from_zero",
            "diagnostic_skipped": True,
        },
    )

    # Validation check: invalid knowledge_level rejected
    bad_val = client.patch(
        "/api/v1/profile/preferences",
        headers=user_a["headers"],
        json={"knowledge_level": "invalid_level"},
    )
    assert bad_val.status_code == 422

    # User B updating their profile cannot affect User A
    client.patch(
        "/api/v1/profile/preferences",
        headers=user_b["headers"],
        json={"preferred_language": "en", "subject_goal": "Music Theory"},
    )
    prof_a = client.get("/api/v1/profile", headers=user_a["headers"]).json()
    assert prof_a["preferred_language"] == "hi"
    assert prof_a["subject_goal"] == "Competitive Aptitude"
    assert prof_a["diagnostic_skipped"] is True
    assert prof_a["diagnostic_score"] is None

    # Learner who skipped diagnostic still receives recommendations & practice questions
    recs = client.get("/api/v1/recommendations", headers=user_a["headers"])
    assert recs.status_code == 200
    assert len(recs.json()["recommendations"]) >= 1
