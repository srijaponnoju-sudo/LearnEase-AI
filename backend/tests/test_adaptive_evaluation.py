"""Tests for adaptive learning, mastery scoring, Mistake Detective, Teach-Back AI, Kaizen/Hansei/Kanban."""

from tests.conftest import register_and_login


def test_mistake_detective_and_adaptive_mastery(client):
    auth = register_and_login(client, "adaptive_learner@example.com")

    # Submit an incorrect answer on Stacks and Queues (Workflow C)
    submit_wrong = client.post(
        "/api/v1/assessments/submit",
        headers=auth["headers"],
        json={
            "assessment_type": "practice",
            "subject": "Computer Science",
            "topic": "Stacks and Queues",
            "difficulty": 2,
            "answers": [
                {
                    "question_id": "q1",
                    "topic": "Stacks and Queues",
                    "question_text": "Which structure removes the most recently pushed item?",
                    "student_answer": "Queue",
                    "expected_answer": "Stack",
                    "source_page": 4,
                }
            ],
        },
    )
    assert submit_wrong.status_code == 200
    body = submit_wrong.json()
    assert len(body["mistakes_detected"]) == 1
    assert body["mistakes_detected"][0]["category"] == "definition_confusion"
    assert body["difficulty_next"] == 1  # Adapted down supportively

    misconceptions = client.get("/api/v1/learning/misconceptions", headers=auth["headers"]).json()
    assert len(misconceptions) == 1
    assert misconceptions[0]["topic"] == "Stacks and Queues"

    # NetworkX knowledge graph reflects topic mastery
    kg = client.get("/api/v1/learning/knowledge-graph", headers=auth["headers"]).json()
    assert len(kg["nodes"]) >= 15
    assert len(kg["edges"]) >= 10


def test_teach_back_distinguishes_fluency_from_understanding(client):
    auth = register_and_login(client, "teachback@example.com")

    # Fluent filler words with zero core biology concepts
    filler = client.post(
        "/api/v1/learning/teach-back",
        headers=auth["headers"],
        json={
            "topic": "Photosynthesis",
            "subject": "Biology",
            "language": "en",
            "prompt_question": "Explain photosynthesis in your own words.",
            "learner_explanation": "This topic is very important and fascinating in science classes everywhere around the world today.",
        },
    )
    assert filler.status_code == 200
    filler_score = filler.json()["overall_score"]

    # Genuine Telugu + concept explanation
    genuine = client.post(
        "/api/v1/learning/teach-back",
        headers=auth["headers"],
        json={
            "topic": "Photosynthesis",
            "subject": "Biology",
            "language": "te",
            "prompt_question": "కిరణజన్య సంయోగక్రియను మీ స్వంత మాటల్లో వివరించండి.",
            "learner_explanation": "మొక్కలు సూర్యరశ్మి మరియు హరితరేణువు (chlorophyll) సహాయంతో నీరు మరియు కార్బన్ డయాక్సైడ్ తీసుకుని గ్లూకోజ్, ఆక్సిజన్ తయారు చేస్తాయి.",
        },
    )
    assert genuine.status_code == 200
    gen_body = genuine.json()
    assert gen_body["overall_score"] > filler_score
    assert gen_body["overall_score"] >= 50.0


def test_hansei_kanban_and_study_plan(client):
    auth = register_and_login(client, "japan_modules@example.com")

    hansei = client.post(
        "/api/v1/learning/hansei",
        headers=auth["headers"],
        json={
            "topic": "Recursion",
            "understood_text": "Function calls itself",
            "confused_text": "I still get confused about where the base case returns",
            "difficulty_text": "Tracing nested calls is hard",
        },
    )
    assert hansei.status_code == 200
    assert hansei.json()["classification"] in ("confused", "needs_revision")

    kanban = client.patch(
        "/api/v1/learning/kanban",
        headers=auth["headers"],
        json={"subject": "Computer Science", "topic": "Recursion", "kanban_status": "learning"},
    )
    assert kanban.status_code == 200
    assert kanban.json()["kanban_status"] == "learning"

    plan = client.post(
        "/api/v1/learning/study-plan/generate",
        headers=auth["headers"],
        json={"subject": "Computer Science", "daily_minutes": 30},
    )
    assert plan.status_code == 200
    assert len(plan.json()) >= 1


def test_curriculum_catalog_and_stage_matched_diagnostic_and_seed(client):
    auth = register_and_login(client, "btech_student@example.com")

    catalog = client.get("/api/v1/curriculum/catalog").json()
    stage_ids = {s["stage_id"] for s in catalog}
    assert {"nursery_primary", "school_6_10", "intermediate", "diploma", "btech"}.issubset(stage_ids)

    btech_diag = client.get("/api/v1/assessments/diagnostic?stage_id=btech", headers=auth["headers"]).json()
    assert any("Stack" in q["question_text"] or "Thermodynamic" in q["question_text"] for q in btech_diag)

    btech_seed = client.post("/api/v1/documents/demo-seed?stage_id=btech", headers=auth["headers"]).json()
    assert "B.Tech" in btech_seed["title"]

    nursery_seed = client.post("/api/v1/documents/demo-seed?stage_id=nursery_primary", headers=auth["headers"]).json()
    assert "Nursery" in nursery_seed["title"]

