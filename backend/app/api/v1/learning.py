"""Adaptive learning, assessments, mastery, knowledge graph, revision, Kaizen/Hansei/Kanban, Teach-Back, and Mistake Detective routes."""

from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_roles
from app.db.session import get_db
from app.models.models import (
    CustomCurriculumCourse,
    LearningReflection,
    MisconceptionRecord,
    StudyPlanTask,
    TeachBackAttempt,
    TopicMastery,
    User,
)
from app.schemas.learning import (
    AssessmentQuestionOut,
    AssessmentSubmitRequest,
    AssessmentSubmitResponse,
    CustomCourseCreateRequest,
    DescriptiveEvalRequest,
    DescriptiveEvalResponse,
    HanseiRequest,
    KanbanUpdateRequest,
    RoadmapRequest,
    StudyPlanRequest,
    TeachBackRequest,
    TeachBackResponse,
)
from app.services.adaptive_service import (
    MASTERY_WEIGHTS,
    classify_hansei_reflection,
    generate_learning_recommendations,
    generate_smart_study_plan,
    get_kaizen_daily_summary,
    get_or_create_topic_mastery,
    reschedule_missed_tasks,
)
from app.services.evaluation_service import (
    evaluate_assessment_submission,
    evaluate_descriptive_answer,
    evaluate_teach_back,
)
from app.services.knowledge_graph import export_graph_with_mastery
from app.services.curriculum_catalog import (
    get_legacy_compatible_catalog,
    get_lessons_for_selection,
    get_official_textbook_links,
    get_questions_for_selection,
    get_stage_for_education_level,
)
from app.services.sample_content import DIAGNOSTIC_BANK


router = APIRouter(tags=["adaptive-learning"])


@router.get("/curriculum/catalog")
def get_curriculum_catalog() -> list:
    return get_legacy_compatible_catalog()


@router.get("/curriculum/subject-detail")
def get_curriculum_subject_detail(
    stage_id: str = "",
    board: str = "",
    subject: str = "",
    db: Session = Depends(get_db),
) -> dict:
    """Return curated + approved dynamic lessons, topics, learning objectives, and question count for a stage/subject."""
    import json

    lessons = get_lessons_for_selection(
        education_level_id=stage_id or None,
        subjects=[subject] if subject else None,
    )
    if subject.strip():
        subj_low = subject.strip().lower()
        lessons = [
            ls
            for ls in lessons
            if subj_low in ls["subject"].lower()
            or ls["subject"].lower() in subj_low
            or (subj_low == "programming" and "java" in ls.get("topic", "").lower())
        ]
    questions = get_questions_for_selection(
        education_level_id=stage_id or None,
        subject=subject or None,
    )
    stmt = select(CustomCurriculumCourse).where(CustomCurriculumCourse.status == "approved")
    if stage_id.strip():
        stmt = stmt.where(CustomCurriculumCourse.stage_id == stage_id.strip())
    if subject.strip():
        stmt = stmt.where(CustomCurriculumCourse.subject.ilike(f"%{subject.strip()}%"))
    approved_custom = db.scalars(stmt.order_by(CustomCurriculumCourse.created_at.desc())).all()

    chapters = [
        {
            "lesson_id": ls.get("lesson_id", ls["topic"]),
            "title": ls["topic"],
            "subject": ls["subject"],
            "difficulty": ls.get("difficulty", "beginner"),
            "prerequisites": ls.get("prerequisites") or [f"Foundational concepts of {ls['subject']}"],
            "common_misconceptions": ls.get("common_misconceptions")
            or [f"Skipping step-by-step reasoning in {ls['topic']}"],
            "learning_objective": ls.get("learning_objective", ""),
            "summary": ls.get("summary", ""),
            "source_type": ls.get("source_type", "curated_sample"),
        }
        for ls in lessons
    ]
    for cc in approved_custom:
        try:
            prereqs = json.loads(cc.prerequisites_json or "[]")
        except ValueError:
            prereqs = []
        chapters.append(
            {
                "lesson_id": f"custom-{cc.id}",
                "title": f"{cc.chapter_title}: {cc.concept_title}",
                "subject": cc.subject,
                "difficulty": "approved_custom",
                "prerequisites": prereqs,
                "common_misconceptions": [],
                "learning_objective": cc.learning_objective,
                "summary": cc.lesson_content[:240],
                "source_type": "approved_curriculum",
            }
        )

    return {
        "stage_id": stage_id,
        "board": board,
        "subject": subject,
        "chapters": chapters,
        "official_resources": get_official_textbook_links(stage_id=stage_id, board=board, subject=subject),
        "practice_question_count": len(questions) + sum(1 for cc in approved_custom if cc.sample_question),
        "has_curated_content": len(chapters) > 0,
    }


@router.post("/curriculum/ai-syllabus")
async def generate_ai_syllabus(
    payload: dict,
    current_user: User = Depends(get_current_user),
) -> dict:
    """Generate a complete, up-to-date syllabus with chapters and subtopics for ANY chosen domain/board/subject."""
    import json
    import re
    from app.services.ai_provider import ai_manager

    stage_id = str(payload.get("stage_id") or "").strip()
    board = str(payload.get("board") or "").strip()
    subject = str(payload.get("subject") or "").strip()
    custom_domain = str(payload.get("custom_domain") or "").strip()
    language = str(payload.get("language") or "en").strip()

    target = custom_domain or subject
    if not target:
        raise HTTPException(status_code=400, detail="Please choose a subject or enter a domain.")

    context_parts = [p for p in (stage_id, board, target) if p]
    lang_label = {"te": "Telugu (keep technical terms in English)", "hi": "Hindi (keep technical terms in English)"}.get(
        language, "English"
    )

    sys_prompt = (
        "You are an expert curriculum architect for Indian school boards (SSC/CBSE/ICSE), Intermediate, "
        "Diploma, B.Tech Engineering, and universal career domains. "
        "Return ONLY a valid JSON array of 6 to 8 syllabus unit objects (no markdown fences). "
        "Each object MUST have: unit_number (int), title (str), subtopics (array of 3-5 specific topic strings), "
        "learning_objective (str), prerequisites (array of 1-2 strings)."
    )
    usr_prompt = (
        f"Generate the complete, updated syllabus and subtopic list for: {' | '.join(context_parts)}.\n"
        f"Language: {lang_label}.\n"
        "Cover all core units from fundamentals to advanced exam/career applications. Return ONLY the JSON array."
    )

    llm_res = await ai_manager.generate(
        system_prompt=sys_prompt,
        user_prompt=usr_prompt,
        fallback_text="",
        temperature=0.3,
    )

    units: list[dict] = []
    if llm_res.ai_mode == "live" and llm_res.text.strip():
        m = re.search(r"\[[\s\S]*\]", llm_res.text.strip())
        if m:
            try:
                parsed = json.loads(m.group(0))
                if isinstance(parsed, list):
                    for idx, u in enumerate(parsed[:10], start=1):
                        if not isinstance(u, dict):
                            continue
                        title = str(u.get("title") or "").strip()
                        subs = [str(s).strip() for s in (u.get("subtopics") or []) if str(s).strip()]
                        if title:
                            units.append(
                                {
                                    "unit_number": int(u.get("unit_number") or idx),
                                    "title": title,
                                    "subtopics": subs or [title],
                                    "learning_objective": str(u.get("learning_objective") or f"Master {title}"),
                                    "prerequisites": [str(p) for p in (u.get("prerequisites") or [])],
                                }
                            )
            except Exception:
                units = []

    if units:
        return {
            "subject": target,
            "board": board,
            "stage_id": stage_id,
            "source_mode": "live_ai",
            "provider_model": llm_res.model,
            "units": units,
        }

    # Deterministic fallback structured syllabus
    lessons = get_lessons_for_selection(education_level_id=stage_id or None, subjects=[target])
    fallback_units = [
        {
            "unit_number": idx,
            "title": ls["topic"],
            "subtopics": ls.get("prerequisites", []) + [ls["topic"], f"Applications of {ls['topic']}"],
            "learning_objective": ls.get("learning_objective", f"Understand {ls['topic']}"),
            "prerequisites": ls.get("prerequisites", []),
        }
        for idx, ls in enumerate(lessons, start=1)
    ]
    return {
        "subject": target,
        "board": board,
        "stage_id": stage_id,
        "source_mode": "curriculum_catalog",
        "provider_model": "curriculum_catalog",
        "units": fallback_units,
    }


@router.get("/curriculum/courses")
def list_custom_courses(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list:
    import json

    stmt = select(CustomCurriculumCourse)
    if current_user.role not in ("teacher", "admin"):
        stmt = stmt.where(CustomCurriculumCourse.status == "approved")
    rows = db.scalars(stmt.order_by(CustomCurriculumCourse.created_at.desc())).all()
    return [
        {
            "id": c.id,
            "stage_id": c.stage_id,
            "board_or_branch": c.board_or_branch,
            "subject": c.subject,
            "chapter_title": c.chapter_title,
            "concept_title": c.concept_title,
            "prerequisites": json.loads(c.prerequisites_json or "[]"),
            "learning_objective": c.learning_objective,
            "lesson_content": c.lesson_content,
            "sample_question": c.sample_question,
            "status": c.status,
            "created_at": c.created_at.isoformat(),
        }
        for c in rows
    ]


@router.post("/curriculum/courses", status_code=201)
def create_custom_course(
    payload: CustomCourseCreateRequest,
    staff_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    import json

    course = CustomCurriculumCourse(
        stage_id=payload.stage_id.strip(),
        board_or_branch=payload.board_or_branch.strip(),
        subject=payload.subject.strip(),
        chapter_title=payload.chapter_title.strip(),
        concept_title=payload.concept_title.strip(),
        prerequisites_json=json.dumps(payload.prerequisites, ensure_ascii=False),
        learning_objective=payload.learning_objective.strip(),
        lesson_content=payload.lesson_content.strip(),
        sample_question=payload.sample_question.strip() if payload.sample_question else None,
        expected_answer=payload.expected_answer.strip() if payload.expected_answer else None,
        status="draft",
        created_by=staff_user.id,
    )
    db.add(course)
    db.commit()
    db.refresh(course)
    return {"id": course.id, "status": course.status, "subject": course.subject, "concept_title": course.concept_title}


@router.patch("/curriculum/courses/{course_id}/approve")
def approve_custom_course(
    course_id: int,
    staff_user: User = Depends(require_roles("teacher", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    course = db.scalar(select(CustomCurriculumCourse).where(CustomCurriculumCourse.id == course_id))
    if course is None:
        raise HTTPException(status_code=404, detail="Course item not found.")
    course.status = "approved"
    course.approved_by = staff_user.id
    db.commit()
    return {"id": course.id, "status": course.status}


@router.get("/assessments/diagnostic", response_model=List[AssessmentQuestionOut])
def get_diagnostic_questions(
    stage_id: str = "",
    subject: str = "",
    current_user: User = Depends(get_current_user),
) -> List[AssessmentQuestionOut]:
    resolved_stage = stage_id
    if not resolved_stage and current_user.learner_profile:
        prof = current_user.learner_profile
        resolved_stage = prof.education_level_id or get_stage_for_education_level(prof.education_level) or ""
    bank = get_questions_for_selection(education_level_id=resolved_stage or None, subject=subject or None) or DIAGNOSTIC_BANK
    if not resolved_stage and not subject:
        non_nursery = [q for q in bank if q.get("education_level_id") != "nursery_primary"]
        if non_nursery:
            bank = non_nursery
    return [
        AssessmentQuestionOut(
            question_id=q["question_id"],
            topic=q["topic"],
            subject=q["subject"],
            difficulty=q["difficulty"],
            question_type=q["question_type"],
            question_text=q["question_text"],
            options=q.get("options", []),
            hint=q.get("hint", ""),
            source_page=q.get("source_page"),
        )
        for q in bank
    ]


@router.get("/assessments/practice-bank")
def get_practice_questions(
    topic: str = "",
    subject: str = "",
    stage_id: str = "",
    question_type: str = "",
    difficulty: int = 1,
    current_user: User = Depends(get_current_user),
) -> list:
    bank = get_questions_for_selection(
        education_level_id=stage_id or None,
        subject=subject or None,
        question_type=question_type or None,
    )
    if topic:
        t_low = topic.strip().lower()
        filtered = [q for q in bank if t_low in q["topic"].lower() or t_low in q["subject"].lower()]
        if filtered:
            bank = filtered

    # Guarantee zero duplicate question_id items in an assessment
    seen_ids = set()
    unique_items = []
    for q in bank:
        if q["question_id"] in seen_ids:
            continue
        seen_ids.add(q["question_id"])
        unique_items.append(
            {
                "question_id": q["question_id"],
                "topic": q["topic"],
                "subject": q["subject"],
                "difficulty": q["difficulty"],
                "question_type": q["question_type"],
                "question_text": q["question_text"],
                "options": q.get("options", []),
                "expected_answer": q["expected_answer"],
                "hint": q.get("hint", ""),
                "explanation": q.get("explanation", ""),
                "learning_objective": q.get("learning_objective", ""),
                "marks": q.get("marks", 1),
                "source_page": q.get("source_page"),
            }
        )
    return unique_items


@router.post("/assessments/generate-quiz")
async def generate_subject_quiz(
    payload: dict,
    current_user: User = Depends(get_current_user),
) -> dict:
    """Generate a timed, subject-specific quiz using Live AI (when available) or filtered curriculum bank."""
    import json
    import random
    import re
    import uuid
    from app.services.ai_provider import ai_manager

    subject = str(payload.get("subject") or "").strip()
    topic = str(payload.get("topic") or "").strip()
    difficulty = max(1, min(3, int(payload.get("difficulty") or 2)))
    count = max(1, min(10, int(payload.get("count") or 5)))
    time_limit_minutes = max(0, min(60, int(payload.get("time_limit_minutes") or 10)))
    language = str(payload.get("language") or "en").strip()

    if not subject and not topic:
        raise HTTPException(status_code=400, detail="Please choose a subject or enter a topic.")

    target_label = f"{subject} — {topic}" if subject and topic else (topic or subject)
    lang_label = {"te": "Telugu (with English technical terms)", "hi": "Hindi (with English technical terms)"}.get(
        language, "clear English"
    )

    sys_prompt = (
        "You are an expert educational assessment designer. "
        "Return ONLY a valid JSON array of MCQ objects with zero markdown fences or commentary. "
        "Each object MUST have: question_text (str), options (array of exactly 4 distinct strings), "
        "expected_answer (string matching one of options verbatim), hint (str), explanation (str), topic (str)."
    )
    usr_prompt = (
        f"Create {count} accurate, unambiguous multiple-choice questions on: {target_label}.\n"
        f"Difficulty level: {difficulty} (1=Beginner, 2=Intermediate, 3=Advanced).\n"
        f"Language: {lang_label}.\n"
        "Stay strictly on the core foundational syllabus of this subject/topic (for Artificial Intelligence: machine learning, neural networks, NLP, computer vision, search, ethics — NOT niche chemistry or drug discovery unless requested). "
        "Ensure factual and mathematical correctness. Return ONLY the JSON array."
    )

    llm_res = await ai_manager.generate(
        system_prompt=sys_prompt,
        user_prompt=usr_prompt,
        fallback_text="",
        temperature=0.3,
    )

    generated_qs: list[dict] = []
    if llm_res.ai_mode == "live" and llm_res.text.strip():
        raw = llm_res.text.strip()
        m = re.search(r"\[[\s\S]*\]", raw)
        if m:
            try:
                parsed = json.loads(m.group(0))
                if isinstance(parsed, list):
                    for idx, item in enumerate(parsed[:count]):
                        if not isinstance(item, dict):
                            continue
                        opts = [str(o) for o in (item.get("options") or []) if str(o).strip()]
                        exp = str(item.get("expected_answer") or "").strip()
                        qt = str(item.get("question_text") or "").strip()
                        if qt and len(opts) >= 2 and exp in opts:
                            opts_final = opts[:4]
                            random.shuffle(opts_final)
                            generated_qs.append(
                                {
                                    "question_id": f"ai-{uuid.uuid4().hex[:8]}-{idx}",
                                    "subject": subject or topic,
                                    "topic": str(item.get("topic") or topic or subject),
                                    "difficulty": difficulty,
                                    "question_type": "mcq",
                                    "question_text": qt,
                                    "options": opts_final,
                                    "expected_answer": exp,
                                    "hint": str(item.get("hint") or "Think through the core principle."),
                                    "explanation": str(item.get("explanation") or ""),
                                }
                            )
            except Exception:
                generated_qs = []

    if generated_qs:
        return {
            "questions": generated_qs,
            "time_limit_minutes": time_limit_minutes,
            "source_mode": "live_ai",
            "provider_model": llm_res.model,
        }

    bank = get_questions_for_selection(subject=subject or None)
    if topic:
        t_low = topic.lower()
        filtered = [q for q in bank if t_low in q["topic"].lower() or t_low in q["question_text"].lower()]
        if filtered:
            bank = filtered
    return {
        "questions": bank[:count],
        "time_limit_minutes": time_limit_minutes,
        "source_mode": "curriculum_bank",
        "provider_model": "curriculum_catalog",
    }


@router.post("/assessments/submit", response_model=AssessmentSubmitResponse)
def submit_assessment(
    payload: AssessmentSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AssessmentSubmitResponse:
    return evaluate_assessment_submission(db, user_id=current_user.id, payload=payload)


@router.post("/learning/teach-back", response_model=TeachBackResponse)
async def submit_teach_back(
    payload: TeachBackRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TeachBackResponse:
    return await evaluate_teach_back(db, user_id=current_user.id, payload=payload)


@router.get("/learning/teach-back/history")
def list_teach_back_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list:
    rows = db.scalars(
        select(TeachBackAttempt)
        .where(TeachBackAttempt.user_id == current_user.id)
        .order_by(TeachBackAttempt.created_at.desc())
        .limit(15)
    ).all()
    return [
        {
            "id": r.id,
            "topic": r.topic,
            "language": r.language,
            "overall_score": r.overall_score,
            "feedback": r.feedback,
            "follow_up_question": r.follow_up_question,
            "ai_mode": r.ai_mode,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


@router.post("/assessments/evaluate-descriptive", response_model=DescriptiveEvalResponse)
async def evaluate_descriptive(
    payload: DescriptiveEvalRequest,
    current_user: User = Depends(get_current_user),
) -> DescriptiveEvalResponse:
    return await evaluate_descriptive_answer(payload)


@router.get("/mastery")
def get_mastery_overview(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    rows = db.scalars(
        select(TopicMastery).where(TopicMastery.user_id == current_user.id).order_by(TopicMastery.estimated_mastery)
    ).all()
    return {
        "formula_explanation": (
            "Estimated mastery combines Accuracy (35%), Teach-Back Explanation (25%), "
            "Retention (20%), Application (10%), and Consistency (10%), damped for low attempt counts. "
            "This is an adaptive learning estimate, not a standardized intelligence test."
        ),
        "weights": MASTERY_WEIGHTS,
        "topics": [
            {
                "id": t.id,
                "subject": t.subject,
                "topic": t.topic,
                "attempt_count": t.attempt_count,
                "correct_count": t.correct_count,
                "incorrect_count": t.incorrect_count,
                "difficulty_level": t.difficulty_level,
                "accuracy_score": t.accuracy_score,
                "explanation_score": t.explanation_score,
                "retention_score": t.retention_score,
                "application_score": t.application_score,
                "consistency_score": t.consistency_score,
                "estimated_mastery": t.estimated_mastery,
                "mastery_confidence": t.mastery_confidence,
                "knowledge_level": t.knowledge_level,
                "evidence_summary": t.evidence_summary,
                "shuhari_stage": t.shuhari_stage,
                "kanban_status": t.kanban_status,
                "last_assessed_at": t.last_assessed_at.isoformat() if t.last_assessed_at else None,
                "next_revision_at": t.next_revision_at.isoformat() if t.next_revision_at else None,
            }
            for t in rows
        ],
    }


@router.get("/learning/knowledge-graph")
def get_knowledge_graph(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    rows = db.scalars(select(TopicMastery).where(TopicMastery.user_id == current_user.id)).all()
    mastery_map = {t.topic: t.estimated_mastery for t in rows}
    return export_graph_with_mastery(mastery_map)


@router.get("/learning/misconceptions")
def list_misconceptions(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list:
    rows = db.scalars(
        select(MisconceptionRecord)
        .where(MisconceptionRecord.user_id == current_user.id)
        .order_by(MisconceptionRecord.last_observed_at.desc())
    ).all()
    return [
        {
            "id": m.id,
            "subject": m.subject,
            "topic": m.topic,
            "category": m.category,
            "example_incorrect_response": m.example_incorrect_response,
            "correct_explanation": m.correct_explanation,
            "recommended_intervention": m.recommended_intervention,
            "evidence_summary": m.evidence_summary,
            "status": m.status,
            "teacher_note": m.teacher_note,
            "last_observed_at": m.last_observed_at.isoformat(),
        }
        for m in rows
    ]


@router.patch("/learning/misconceptions/{misconception_id}/resolve")
def resolve_misconception(
    misconception_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    mc = db.scalar(
        select(MisconceptionRecord).where(
            MisconceptionRecord.id == misconception_id,
            MisconceptionRecord.user_id == current_user.id,
        )
    )
    if mc is None:
        raise HTTPException(status_code=404, detail="Misconception record not found.")
    mc.status = "resolved"
    db.commit()
    return {"status": "resolved", "id": misconception_id}


@router.get("/recommendations")
def get_recommendations(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    return {
        "recommendations": generate_learning_recommendations(db, current_user.id),
        "kaizen": get_kaizen_daily_summary(db, current_user.id),
    }


@router.get("/revision/due")
def get_due_revisions(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list:
    from app.services.fsrs_service import compute_retrievability, derive_stability_and_difficulty

    now = datetime.now(timezone.utc)
    rows = db.scalars(select(TopicMastery).where(TopicMastery.user_id == current_user.id)).all()
    due = []
    for t in rows:
        nr = t.next_revision_at
        if nr is None:
            continue
        if nr.tzinfo is None:
            nr = nr.replace(tzinfo=timezone.utc)
        lr = t.last_reviewed_at
        if lr is not None and lr.tzinfo is None:
            lr = lr.replace(tzinfo=timezone.utc)
        elapsed_days = max(0.0, (now - lr).total_seconds() / 86400.0) if lr else 0.0
        stability, difficulty = derive_stability_and_difficulty(
            last_reviewed_at=t.last_reviewed_at,
            next_revision_at=t.next_revision_at,
            difficulty_level=t.difficulty_level,
            accuracy_score=t.accuracy_score,
            attempt_count=t.attempt_count,
        )
        retrievability = compute_retrievability(elapsed_days, stability)
        due.append(
            {
                "topic": t.topic,
                "subject": t.subject,
                "estimated_mastery": t.estimated_mastery,
                "next_revision_at": nr.isoformat(),
                "is_due_now": nr <= now,
                "stability_days": stability,
                "fsrs_difficulty": difficulty,
                "retrievability_pct": round(retrievability * 100),
            }
        )
    return sorted(due, key=lambda x: x["next_revision_at"])


@router.post("/revision/review")
def submit_fsrs_review(
    payload: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Record an FSRS spaced-repetition review rating (1=Again, 2=Hard, 3=Good, 4=Easy)."""
    from app.services.adaptive_service import compute_mastery_estimate, compute_shuhari_stage
    from app.services.fsrs_service import derive_stability_and_difficulty, schedule_fsrs_review

    topic = str(payload.get("topic") or "").strip()
    subject = str(payload.get("subject") or "General").strip() or "General"
    rating = int(payload.get("rating") or 3)
    if not topic:
        raise HTTPException(status_code=400, detail="topic is required.")
    if rating not in (1, 2, 3, 4):
        raise HTTPException(status_code=400, detail="rating must be 1 (Again), 2 (Hard), 3 (Good), or 4 (Easy).")

    tm = get_or_create_topic_mastery(db, user_id=current_user.id, subject=subject, topic=topic)
    now = datetime.now(timezone.utc)
    lr = tm.last_reviewed_at
    if lr is not None and lr.tzinfo is None:
        lr = lr.replace(tzinfo=timezone.utc)
    elapsed_days = max(0.0, (now - lr).total_seconds() / 86400.0) if lr else 1.0

    cur_stability, cur_difficulty = derive_stability_and_difficulty(
        last_reviewed_at=tm.last_reviewed_at,
        next_revision_at=tm.next_revision_at,
        difficulty_level=tm.difficulty_level,
        accuracy_score=tm.accuracy_score,
        attempt_count=tm.attempt_count,
    )
    sched = schedule_fsrs_review(
        current_stability=cur_stability,
        current_difficulty=cur_difficulty,
        elapsed_days=elapsed_days,
        rating=rating,
    )

    retention_map = {1: 0.25, 2: 0.60, 3: 0.85, 4: 0.96}
    tm.retention_score = round(0.45 * tm.retention_score + 0.55 * retention_map[rating], 4)
    tm.last_reviewed_at = now
    tm.next_revision_at = sched["next_revision_at"]  # type: ignore[assignment]
    tm.estimated_mastery = compute_mastery_estimate(tm)
    tm.shuhari_stage = compute_shuhari_stage(tm)
    db.commit()

    return {
        "topic": tm.topic,
        "subject": tm.subject,
        "rating": rating,
        "interval_days": sched["interval_days"],
        "stability_days": sched["stability_days"],
        "fsrs_difficulty": sched["difficulty"],
        "retrievability_pct": round(float(sched["retrievability"]) * 100),  # type: ignore[arg-type]
        "next_revision_at": tm.next_revision_at.isoformat(),
        "estimated_mastery": tm.estimated_mastery,
    }


@router.get("/learning/study-plan")
def get_study_plan(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list:
    tasks = db.scalars(
        select(StudyPlanTask)
        .where(StudyPlanTask.user_id == current_user.id)
        .order_by(StudyPlanTask.scheduled_date, StudyPlanTask.priority)
    ).all()
    return [
        {
            "id": t.id,
            "subject": t.subject,
            "topic": t.topic,
            "task_type": t.task_type,
            "scheduled_date": t.scheduled_date,
            "estimated_minutes": t.estimated_minutes,
            "status": t.status,
            "reason": t.reason,
        }
        for t in tasks
    ]


@router.post("/learning/roadmap")
def generate_personalized_roadmap(
    payload: RoadmapRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Build or adjust an evidence-grounded learning roadmap persisted via StudyPlanTask and LearnerProfile."""
    if current_user.learner_profile:
        current_user.learner_profile.subject_goal = payload.target_goal
        current_user.learner_profile.daily_study_minutes = payload.daily_minutes
        current_user.learner_profile.preferred_language = payload.preferred_language
        current_user.learner_profile.knowledge_level = payload.current_level

    tasks = generate_smart_study_plan(
        db,
        user_id=current_user.id,
        subject=payload.target_subject,
        exam_date=None,
        daily_minutes=payload.daily_minutes,
    )
    masteries = db.scalars(
        select(TopicMastery).where(TopicMastery.user_id == current_user.id)
    ).all()
    weak_topics = [m.topic for m in masteries if m.estimated_mastery < 0.55]
    completed_topics = [m.topic for m in masteries if m.estimated_mastery >= 0.70]
    from app.services.knowledge_graph import get_prerequisites

    prereqs = get_prerequisites(payload.target_subject)
    milestones = [
        {
            "phase": "Understand & Diagnose",
            "detail": f"Check prerequisites and complete a baseline quiz for {payload.target_subject}.",
            "checkpoint": "Diagnostic quiz + prerequisite review",
        },
        {
            "phase": "Learn & Practise",
            "detail": f"Study core concepts at {payload.current_level.replace('_', ' ')} level in {payload.preferred_language.upper()} ({payload.daily_minutes} mins/day).",
            "checkpoint": "Structured AI Tutor lesson + 3–5 practice questions",
        },
        {
            "phase": "Evaluate & Revise",
            "detail": "Complete Teach-Back explanation and schedule spaced-repetition reviews for weak areas.",
            "checkpoint": "Teach-Back >= 65% + SM-2 revision review",
        },
    ]
    return {
        "target_goal": payload.target_goal,
        "target_subject": payload.target_subject,
        "current_level": payload.current_level,
        "preferred_language": payload.preferred_language,
        "daily_minutes": payload.daily_minutes,
        "target_weeks": payload.target_weeks,
        "prerequisites": prereqs,
        "milestones": milestones,
        "daily_activities": [
            {
                "id": t.id,
                "topic": t.topic,
                "scheduled_date": t.scheduled_date,
                "estimated_minutes": t.estimated_minutes,
                "reason": t.reason,
            }
            for t in tasks
        ],
        "progress_evidence": {
            "weak_topics": weak_topics,
            "completed_topics": completed_topics,
            "total_tracked_topics": len(masteries),
        },
        "note": "Roadmap pacing adjusts automatically from your actual assessments and revision schedule; no exam outcome is guaranteed.",
    }


@router.post("/learning/study-plan/generate")
def create_study_plan(
    payload: StudyPlanRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list:
    tasks = generate_smart_study_plan(
        db,
        user_id=current_user.id,
        subject=payload.subject,
        exam_date=payload.exam_date,
        daily_minutes=payload.daily_minutes,
    )
    return [
        {
            "id": t.id,
            "subject": t.subject,
            "topic": t.topic,
            "task_type": t.task_type,
            "scheduled_date": t.scheduled_date,
            "estimated_minutes": t.estimated_minutes,
            "status": t.status,
            "reason": t.reason,
        }
        for t in tasks
    ]


@router.post("/learning/roadmap")
def generate_personalized_roadmap(
    payload: RoadmapRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Build or adjust an evidence-grounded learning roadmap persisted via StudyPlanTask and LearnerProfile."""
    if current_user.learner_profile:
        current_user.learner_profile.subject_goal = payload.target_goal
        current_user.learner_profile.daily_study_minutes = payload.daily_minutes
        current_user.learner_profile.preferred_language = payload.preferred_language
        current_user.learner_profile.knowledge_level = payload.current_level

    tasks = generate_smart_study_plan(
        db,
        user_id=current_user.id,
        subject=payload.target_subject,
        exam_date=None,
        daily_minutes=payload.daily_minutes,
    )
    masteries = db.scalars(
        select(TopicMastery).where(TopicMastery.user_id == current_user.id)
    ).all()
    weak_topics = [m.topic for m in masteries if m.estimated_mastery < 0.55]
    completed_topics = [m.topic for m in masteries if m.estimated_mastery >= 0.70]
    from app.services.knowledge_graph import get_prerequisites

    prereqs = get_prerequisites(payload.target_subject)
    milestones = [
        {
            "phase": "Understand & Diagnose",
            "detail": f"Check prerequisites and complete a baseline quiz for {payload.target_subject}.",
            "checkpoint": "Diagnostic quiz + prerequisite review",
        },
        {
            "phase": "Learn & Practise",
            "detail": f"Study core concepts at {payload.current_level.replace('_', ' ')} level in {payload.preferred_language.upper()} ({payload.daily_minutes} mins/day).",
            "checkpoint": "Structured AI Tutor lesson + 3–5 practice questions",
        },
        {
            "phase": "Evaluate & Revise",
            "detail": "Complete Teach-Back explanation and schedule spaced-repetition reviews for weak areas.",
            "checkpoint": "Teach-Back >= 65% + SM-2 revision review",
        },
    ]
    return {
        "target_goal": payload.target_goal,
        "target_subject": payload.target_subject,
        "current_level": payload.current_level,
        "preferred_language": payload.preferred_language,
        "daily_minutes": payload.daily_minutes,
        "target_weeks": payload.target_weeks,
        "prerequisites": prereqs,
        "milestones": milestones,
        "daily_activities": [
            {
                "id": t.id,
                "topic": t.topic,
                "scheduled_date": t.scheduled_date,
                "estimated_minutes": t.estimated_minutes,
                "reason": t.reason,
            }
            for t in tasks
        ],
        "progress_evidence": {
            "weak_topics": weak_topics,
            "completed_topics": completed_topics,
            "total_tracked_topics": len(masteries),
        },
        "note": "Roadmap pacing adjusts automatically from your actual assessments and revision schedule; no exam outcome is guaranteed.",
    }


@router.post("/learning/study-plan/reschedule")
def reschedule_study_plan(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list:
    tasks = reschedule_missed_tasks(db, current_user.id)
    return [
        {
            "id": t.id,
            "topic": t.topic,
            "scheduled_date": t.scheduled_date,
            "status": t.status,
            "reason": t.reason,
        }
        for t in tasks
    ]


@router.patch("/learning/study-plan/{task_id}/complete")
def complete_plan_task(
    task_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    task = db.scalar(
        select(StudyPlanTask).where(StudyPlanTask.id == task_id, StudyPlanTask.user_id == current_user.id)
    )
    if task is None:
        raise HTTPException(status_code=404, detail="Study plan task not found.")
    task.status = "completed"
    db.commit()
    return {"id": task.id, "status": task.status}


@router.post("/learning/hansei")
def submit_hansei_reflection(
    payload: HanseiRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    classification = classify_hansei_reflection(
        understood_text=payload.understood_text,
        confused_text=payload.confused_text,
        difficulty_text=payload.difficulty_text,
        self_explain_text=payload.self_explain_text,
    )
    rec = LearningReflection(
        user_id=current_user.id,
        topic=payload.topic,
        understood_text=payload.understood_text,
        confused_text=payload.confused_text,
        difficulty_text=payload.difficulty_text,
        next_action_text=payload.next_action_text,
        self_explain_text=payload.self_explain_text,
        classification=classification,
    )
    db.add(rec)
    if classification in ("confused", "needs_revision"):
        tm = get_or_create_topic_mastery(db, user_id=current_user.id, subject="Core STEM", topic=payload.topic)
        tm.kanban_status = "needs_revision"
    db.commit()
    db.refresh(rec)
    return {
        "id": rec.id,
        "topic": rec.topic,
        "classification": rec.classification,
        "message": f"Reflection recorded as '{classification}' and synced to your adaptive plan.",
    }


@router.patch("/learning/kanban")
def move_kanban_card(
    payload: KanbanUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    tm = get_or_create_topic_mastery(db, user_id=current_user.id, subject=payload.subject, topic=payload.topic)
    if payload.kanban_status == "mastered" and tm.estimated_mastery < 0.7:
        raise HTTPException(
            status_code=400,
            detail=(
                f"'{tm.topic}' is at {round(tm.estimated_mastery * 100)}% estimated mastery. "
                "Complete practice questions or a Teach-Back explanation (>=70% mastery) before marking it Mastered."
            ),
        )
    tm.kanban_status = payload.kanban_status
    db.commit()
    return {"topic": tm.topic, "kanban_status": tm.kanban_status}


@router.get("/learning/guided-state")
def get_guided_learning_state(
    topic: str = "General",
    subject: str = "General",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Return the 8-step Stage 4 Guided Learning state and next-topic unlock status."""
    from app.models.models import LearningSession
    from app.services.knowledge_graph import get_next_topics, get_prerequisites

    clean_topic = (topic or "General").strip() or "General"
    tm = db.scalar(
        select(TopicMastery).where(
            TopicMastery.user_id == current_user.id,
            TopicMastery.topic == clean_topic,
        )
    )
    tb_rows = db.scalars(
        select(TeachBackAttempt).where(
            TeachBackAttempt.user_id == current_user.id,
            TeachBackAttempt.topic == clean_topic,
        )
    ).all()
    studied_session = db.scalar(
        select(LearningSession).where(
            LearningSession.user_id == current_user.id,
            LearningSession.topic == clean_topic,
        )
    )

    mastery = float(tm.estimated_mastery) if tm else 0.0
    attempts = int(tm.attempt_count) if tm else 0
    tb_count = len(tb_rows)
    best_tb = max((float(r.overall_score) for r in tb_rows), default=0.0)

    prerequisites = get_prerequisites(clean_topic)
    next_topics = get_next_topics(clean_topic)
    unlocked_next = (attempts >= 1 and mastery >= 0.6) or (tb_count >= 1 and best_tb >= 0.6)

    steps = [
        {"id": "diagnose", "label": "1. Diagnose", "done": attempts >= 1 or tb_count >= 1},
        {"id": "teach", "label": "2. Teach", "done": studied_session is not None or attempts >= 1},
        {"id": "ask_back", "label": "3. Ask Back", "done": tb_count >= 1},
        {"id": "hint", "label": "4. Hint", "done": False},
        {"id": "simpler", "label": "5. Simpler", "done": False},
        {"id": "example", "label": "6. Worked Example", "done": False},
        {"id": "quiz", "label": "7. Quiz", "done": attempts >= 1 and mastery >= 0.6},
        {"id": "unlock_next", "label": "8. Unlock Next", "done": unlocked_next},
    ]

    return {
        "topic": clean_topic,
        "subject": subject,
        "mastery_pct": round(mastery * 100),
        "attempt_count": attempts,
        "teach_back_count": tb_count,
        "best_teach_back_pct": round(best_tb * 100),
        "prerequisites": prerequisites,
        "next_topics": next_topics,
        "unlocked_next": unlocked_next,
        "unlock_requirement": (
            "Pass the topic quiz (>= 60% mastery) or complete a Teach-Back check (>= 60%) to unlock the next topic."
        ),
        "steps": steps,
    }
