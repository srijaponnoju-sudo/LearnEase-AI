"""Evaluation engines: AI Mistake Detective, Misconception Mapper, Teach-Back AI, and Descriptive Answer Evaluator."""

import json
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.models import (
    AssessmentAttempt,
    MisconceptionRecord,
    QuestionAttempt,
    TeachBackAttempt,
)
from app.schemas.learning import (
    AssessmentSubmitRequest,
    AssessmentSubmitResponse,
    DescriptiveEvalRequest,
    DescriptiveEvalResponse,
    MistakeAnalysisOut,
    TeachBackRequest,
    TeachBackResponse,
)
from app.services.adaptive_service import update_mastery_from_assessment
from app.services.ai_provider import ai_manager
from app.services.cross_lingual import expand_cross_lingual_query
from app.services.sample_content import TEACH_BACK_RUBRIC_TOPICS


MISCONCEPTION_RULES: Dict[str, Dict[str, Any]] = {
    "Stacks and Queues": {
        "category": "definition_confusion",
        "correct_explanation": "A Stack removes the newest item (LIFO: Last In, First Out via push/pop), whereas a Queue removes the oldest item (FIFO: First In, First Out via enqueue/dequeue).",
        "comparison_points": [
            "Stack: LIFO — Top only (like stacked plates or Undo button).",
            "Queue: FIFO — Rear insert, Front remove (like a bus ticket line).",
        ],
        "recommended_intervention": "Compare LIFO vs FIFO diagrams and solve 3 trace questions on push/pop vs enqueue/dequeue.",
    },
    "Ohm's Law": {
        "category": "formula_inversion",
        "correct_explanation": "Ohm's Law states V = I * R. Therefore I = V / R (not V * R) and R = V / I.",
        "comparison_points": [
            "Higher voltage (V) pushes more current (I) when R is fixed.",
            "Higher resistance (R) reduces current (I) when V is fixed.",
        ],
        "recommended_intervention": "Practice rearranging the V-I-R triangle with 3 numeric exercises.",
    },
    "Percentages": {
        "category": "base_value_error",
        "correct_explanation": "Discount and percentage change apply to the CURRENT base price: Discount = (Rate / 100) * Marked Price.",
        "comparison_points": [
            "Discount amount is subtracted from marked price to get selling price.",
            "Successive +20% then -20% changes apply to different bases (100 -> 120 -> 96).",
        ],
        "recommended_intervention": "Work through 3 local market discount examples step-by-step.",
    },
    "Recursion": {
        "category": "missing_base_case",
        "correct_explanation": "Every recursive function must have a reachable base case; otherwise calls stack endlessly until stack overflow.",
        "comparison_points": [
            "Base case: stops recursion immediately.",
            "Recursive step: shrinks problem toward base case.",
        ],
        "recommended_intervention": "Trace factorial(3) call stack frames on paper before coding.",
    },
    "Photosynthesis": {
        "category": "input_output_confusion",
        "correct_explanation": "Plants take in CO2 and water using chlorophyll + sunlight to produce glucose and release oxygen.",
        "comparison_points": [
            "Inputs: Carbon dioxide (CO2) + Water (H2O) + Light.",
            "Outputs: Glucose (C6H12O6) + Oxygen (O2).",
        ],
        "recommended_intervention": "Review the balanced equation and do a 1-minute Teach-Back summary.",
    },
    "Linear Equations": {
        "category": "equation_balancing_error",
        "correct_explanation": "To isolate x in ax + b = c, subtract b from BOTH sides first (ax = c - b), then divide by a.",
        "comparison_points": [
            "Always perform the same inverse operation on both LHS and RHS.",
            "Verify your answer by substituting x back into the original equation.",
        ],
        "recommended_intervention": "Solve 3 one-step and two-step linear equations with substitution checks.",
    },
    "Calculus": {
        "category": "power_rule_error",
        "correct_explanation": "By the power rule, d/dx(x^n) = n * x^(n-1). Bring down the exponent and subtract 1.",
        "comparison_points": [
            "Derivative of x^3 is 3x^2 (exponent drops by 1).",
            "Integral increases exponent; derivative decreases exponent.",
        ],
        "recommended_intervention": "Practice 3 differentiation problems comparing power rule vs integral rule.",
    },
    "Digital Logic Gates": {
        "category": "gate_universality_confusion",
        "correct_explanation": "NAND and NOR are Universal Gates because NOT, AND, and OR can all be constructed using only NANDs or only NORs.",
        "comparison_points": [
            "Basic gates: AND, OR, NOT.",
            "Universal gates: NAND, NOR.",
        ],
        "recommended_intervention": "Draw the NAND-only equivalent of NOT and AND gates.",
    },
    "Strength of Materials": {
        "category": "formula_confusion",
        "correct_explanation": "Stress = Force / Area, Strain = delta L / L, and Young's Modulus E = Stress / Strain.",
        "comparison_points": [
            "Stress unit: N/m^2 (Pascal). Strain is dimensionless.",
            "Young's Modulus measures stiffness in the linear elastic region.",
        ],
        "recommended_intervention": "Solve 3 axial stress-strain numeric exercises.",
    },
    "Thermodynamics & LTI Systems": {
        "category": "entropy_law_confusion",
        "correct_explanation": "The Second Law of Thermodynamics states total entropy of an isolated system never decreases (dS >= 0).",
        "comparison_points": [
            "First Law: Energy conservation (dQ = dU + dW).",
            "Second Law: Direction of spontaneous processes & entropy increase.",
        ],
        "recommended_intervention": "Contrast reversible vs irreversible heat cycles in Teach-Back.",
    },
    "Java Arrays": {
        "category": "off_by_one_indexing",
        "correct_explanation": "Java arrays are zero-indexed: valid indices run from 0 to arr.length - 1. Accessing arr[arr.length] throws ArrayIndexOutOfBoundsException.",
        "comparison_points": [
            "First element is arr[0]; third element is arr[2].",
            "Loop condition should be i < arr.length (strictly less than).",
        ],
        "recommended_intervention": "Trace a 4-element array index-by-index on paper before running loops.",
    },
    "Newton's Laws of Motion": {
        "category": "force_velocity_confusion",
        "correct_explanation": "Net force causes acceleration (change in velocity), not velocity itself: F = m * a. An object with zero net force keeps constant velocity.",
        "comparison_points": [
            "1st Law (Inertia): Constant velocity when net F = 0.",
            "2nd Law: F = m * a. 3rd Law: Action and reaction act on DIFFERENT bodies.",
        ],
        "recommended_intervention": "Draw free-body force diagrams and separate velocity from acceleration.",
    },
    "Atomic Structure": {
        "category": "subatomic_charge_confusion",
        "correct_explanation": "Protons (+1) and neutrons (0) sit in the dense nucleus; electrons (-1) orbit outside. Atomic number Z equals proton count.",
        "comparison_points": [
            "Mass number A = protons + neutrons.",
            "Neutral atom has equal protons and electrons.",
        ],
        "recommended_intervention": "Build Bohr shell diagrams for Carbon (Z=6) and Oxygen (Z=8).",
    },
    "English Grammar": {
        "category": "subject_verb_agreement_error",
        "correct_explanation": "In simple present tense, singular third-person subjects (he, she, it) take -s/-es ('She goes'), while plural subjects take the base verb ('They go').",
        "comparison_points": [
            "Singular: He/She/It + verb-s (or 'does' + base verb).",
            "Plural / I / You: base verb (or 'do' + base verb).",
        ],
        "recommended_intervention": "Practise 5 subject-verb agreement sentences aloud with he/she vs they.",
    },
    "Quantitative Aptitude & Reasoning": {
        "category": "base_value_error",
        "correct_explanation": "Successive percentage changes apply to the updated base: +20% turns 100 into 120, and -20% of 120 is 24, giving 96 (a net 4% decrease).",
        "comparison_points": [
            "Always recalculate the current base before applying the second percentage.",
            "Formula shortcut for +x% and -x%: net change = -(x^2 / 100)%.",
        ],
        "recommended_intervention": "Solve 3 successive discount/markup problems writing intermediate totals.",
    },
    "Machine Learning": {
        "category": "overfitting_evaluation_error",
        "correct_explanation": "Evaluating on training data only measures memorization. Always evaluate on an unseen test split to verify generalization.",
        "comparison_points": [
            "Overfitting: High training accuracy, low test accuracy.",
            "Generalization: Consistent accuracy on unseen validation/test data.",
        ],
        "recommended_intervention": "Compare train vs test accuracy on a sample train_test_split exercise.",
    },
}


def _classify_mistake(topic: str, question_text: str, student_answer: str, expected_answer: str) -> MistakeAnalysisOut:
    rule = MISCONCEPTION_RULES.get(topic)
    if rule:
        return MistakeAnalysisOut(
            topic=topic,
            category=rule["category"],
            evidence=f"For '{question_text[:90]}', learner answered '{student_answer}' instead of '{expected_answer}'.",
            correct_explanation=rule["correct_explanation"],
            comparison_points=rule["comparison_points"],
            recommended_intervention=rule["recommended_intervention"],
        )

    low_topic = topic.lower()
    if any(k in low_topic for k in ("python", "java", "array", "recursion", "stack", "loop", "algorithm", "programming")):
        cat = "programming_logic_trace_error"
        hint_points = [
            "Trace variable values line-by-line before choosing the output.",
            "Check boundary conditions (0-based indexing, loop termination, base case).",
        ]
    elif any(k in low_topic for k in ("math", "equation", "calculus", "percent", "algebra", "aptitude")):
        cat = "intermediate_step_error"
        hint_points = [
            "Write each intermediate arithmetic/algebra step explicitly.",
            "Substitute your answer back into the original problem to verify.",
        ]
    elif any(k in low_topic for k in ("grammar", "english", "tense", "language")):
        cat = "grammar_rule_mismatch"
        hint_points = [
            "Check whether the subject is singular or plural first.",
            "Verify tense consistency (present, past, or future) across the sentence.",
        ]
    else:
        cat = "conceptual_gap"
        hint_points = [
            "Distinguish the core definition from its real-world application.",
            "Check units, conditions, and cause-and-effect direction.",
        ]

    return MistakeAnalysisOut(
        topic=topic,
        category=cat,
        evidence=f"For '{question_text[:90]}', learner answered '{student_answer}' instead of '{expected_answer}'.",
        correct_explanation=f"Expected '{expected_answer}'. Review the core principle for {topic} and work through one simpler example first.",
        comparison_points=hint_points,
        recommended_intervention=f"Ask the AI Tutor for a simpler step-by-step example on {topic}, then try one more check question.",
    )


def evaluate_assessment_submission(
    db: Session,
    *,
    user_id: int,
    payload: AssessmentSubmitRequest,
) -> AssessmentSubmitResponse:
    """Grade quiz/diagnostic submission, detect misconceptions, update mastery & XP idempotently."""
    if payload.client_event_id:
        existing_attempt = db.scalar(
            select(AssessmentAttempt).where(
                AssessmentAttempt.user_id == user_id,
                AssessmentAttempt.client_event_id == payload.client_event_id,
            )
        )
        if existing_attempt is not None:
            pct = round((existing_attempt.score / max(1.0, existing_attempt.max_score)) * 100.0, 1)
            return AssessmentSubmitResponse(
                attempt_id=existing_attempt.id,
                score=existing_attempt.score,
                max_score=existing_attempt.max_score,
                percentage=pct,
                mastery_estimate=0.0,
                difficulty_next=existing_attempt.difficulty,
                shuhari_stage="shu",
                xp_awarded=0,
                question_feedback=[],
                mistakes_detected=[],
            )

    correct_count = 0
    incorrect_count = 0
    total_score = 0.0
    max_score = float(len(payload.answers))

    attempt = AssessmentAttempt(
        user_id=user_id,
        assessment_type=payload.assessment_type,
        subject=payload.subject,
        topic=payload.topic,
        difficulty=payload.difficulty,
        score=0.0,
        max_score=max_score,
        client_event_id=payload.client_event_id,
    )
    db.add(attempt)
    db.flush()

    q_feedback: List[Dict[str, Any]] = []
    mistakes: List[MistakeAnalysisOut] = []

    for item in payload.answers:
        is_correct = item.student_answer.strip().lower() == item.expected_answer.strip().lower()
        partial = 1.0 if is_correct else 0.0
        err_cat: Optional[str] = None

        if is_correct:
            correct_count += 1
            total_score += 1.0
            fb_text = f"Correct! Verified answer: {item.expected_answer}."
        else:
            incorrect_count += 1
            analysis = _classify_mistake(item.topic, item.question_text, item.student_answer, item.expected_answer)
            err_cat = analysis.category
            fb_text = f"{analysis.correct_explanation} ({analysis.recommended_intervention})"
            mistakes.append(analysis)

            # Upsert structured MisconceptionRecord
            existing_mc = db.scalar(
                select(MisconceptionRecord).where(
                    MisconceptionRecord.user_id == user_id,
                    MisconceptionRecord.topic == item.topic,
                    MisconceptionRecord.category == analysis.category,
                )
            )
            if existing_mc is None:
                db.add(
                    MisconceptionRecord(
                        user_id=user_id,
                        subject=payload.subject,
                        topic=item.topic,
                        category=analysis.category,
                        example_incorrect_response=item.student_answer,
                        correct_explanation=analysis.correct_explanation,
                        recommended_intervention=analysis.recommended_intervention,
                        evidence_summary=analysis.evidence,
                        status="active",
                    )
                )
            else:
                existing_mc.example_incorrect_response = item.student_answer
                existing_mc.evidence_summary = analysis.evidence
                existing_mc.status = "active"
                existing_mc.last_observed_at = datetime.now(timezone.utc)

        db.add(
            QuestionAttempt(
                attempt_id=attempt.id,
                user_id=user_id,
                topic=item.topic,
                question_text=item.question_text,
                student_answer=item.student_answer,
                expected_answer=item.expected_answer,
                is_correct=is_correct,
                partial_credit=partial,
                error_category=err_cat,
                feedback_text=fb_text,
                source_page=item.source_page,
            )
        )
        q_feedback.append(
            {
                "question_id": item.question_id,
                "topic": item.topic,
                "is_correct": is_correct,
                "expected_answer": item.expected_answer,
                "feedback": fb_text,
                "error_category": err_cat,
                "source_page": item.source_page,
            }
        )

    attempt.score = total_score
    score_ratio = total_score / max(1.0, max_score)

    # Update mastery per topic represented
    topics_seen = {}
    for item in payload.answers:
        t_entry = topics_seen.setdefault(item.topic, {"c": 0, "i": 0})
        if item.student_answer.strip().lower() == item.expected_answer.strip().lower():
            t_entry["c"] += 1
        else:
            t_entry["i"] += 1

    last_tm = None
    for t_name, counts in topics_seen.items():
        t_ratio = counts["c"] / max(1, counts["c"] + counts["i"])
        last_tm = update_mastery_from_assessment(
            db,
            user_id=user_id,
            subject=payload.subject,
            topic=t_name,
            correct_delta=counts["c"],
            incorrect_delta=counts["i"],
            score_ratio=t_ratio,
            difficulty_used=payload.difficulty,
        )

    from app.services.engagement_service import award_xp_and_badges

    xp_earned = max(10, correct_count * 15 + 5)
    award_xp_and_badges(
        db,
        user_id=user_id,
        xp=xp_earned,
        coins=max(2, correct_count * 3),
        reason=f"Completed {payload.assessment_type} on {payload.topic}",
        source_type="assessment",
        badge_trigger="first_quiz",
        mission_code="solve_questions",
        mission_increment=len(payload.answers),
    )

    db.commit()
    return AssessmentSubmitResponse(
        attempt_id=attempt.id,
        score=total_score,
        max_score=max_score,
        percentage=round(score_ratio * 100.0, 1),
        mastery_estimate=last_tm.estimated_mastery if last_tm else 0.0,
        difficulty_next=last_tm.difficulty_level if last_tm else payload.difficulty,
        shuhari_stage=(last_tm.shuhari_stage if last_tm else "shu"),  # type: ignore[arg-type]
        xp_awarded=xp_earned,
        question_feedback=q_feedback,
        mistakes_detected=mistakes,
    )


async def evaluate_teach_back(
    db: Session,
    *,
    user_id: int,
    payload: TeachBackRequest,
) -> TeachBackResponse:
    """
    Evaluate learner's own-words explanation (supports Telugu, Hindi, English, mixed).
    Never rewards verbose fluency alone — requires conceptual keyword/cross-lingual coverage.
    """
    rubric_info = TEACH_BACK_RUBRIC_TOPICS.get(
        payload.topic,
        {
            "key_concepts": [w.lower() for w in payload.topic.split() if len(w) > 3],
            "telugu_keywords": [],
            "hindi_keywords": [],
            "misconception_phrases": [],
            "model_points": [f"Core definition and real-world example of {payload.topic}."],
        },
    )

    _, expanded_tokens = expand_cross_lingual_query(payload.learner_explanation)
    expanded_joined = " ".join(expanded_tokens) + " " + payload.learner_explanation.lower()

    expected_concepts: List[str] = rubric_info["key_concepts"]
    matched = []
    missing = []
    for concept in expected_concepts:
        if concept in expanded_joined:
            matched.append(concept)
        else:
            missing.append(concept)

    # Also check native-script keywords directly
    native_hits = sum(
        1
        for kw in (rubric_info.get("telugu_keywords", []) + rubric_info.get("hindi_keywords", []))
        if kw.lower() in payload.learner_explanation.lower()
    )
    concept_coverage = min(
        1.0,
        (len(matched) + 0.5 * native_hits) / max(1, len(expected_concepts)),
    )

    found_misconceptions = [
        phrase
        for phrase in rubric_info.get("misconception_phrases", [])
        if phrase in payload.learner_explanation.lower()
    ]

    word_count = len(payload.learner_explanation.split())
    # Clarity is capped by conceptual coverage so fluent nonsense cannot score high
    raw_clarity = min(1.0, word_count / 25.0)
    clarity_score = round(min(raw_clarity, max(0.25, concept_coverage + 0.2)), 2)
    conceptual_correctness = round(max(0.0, concept_coverage - 0.25 * len(found_misconceptions)), 2)
    independence_score = round(min(1.0, 0.7 * conceptual_correctness + 0.3 * clarity_score), 2)

    rubric_scores = {
        "conceptual_correctness": conceptual_correctness,
        "important_concepts_included": round(concept_coverage, 2),
        "missing_information_penalty": round(1.0 - concept_coverage, 2),
        "misconceptions_detected": float(len(found_misconceptions)),
        "clarity": clarity_score,
        "independent_explanation": independence_score,
    }
    overall_score = round(
        100.0 * (0.40 * conceptual_correctness + 0.30 * concept_coverage + 0.15 * clarity_score + 0.15 * independence_score),
        1,
    )

    if payload.language == "te":
        fallback_fb = (
            f"మీరు {payload.topic} గురించి వివరించిన అంశాలలో {len(matched)}/{len(expected_concepts)} ముఖ్య భావనలు కవర్ అయ్యాయి. "
            + (f"తప్పిపోయిన ముఖ్యాంశాలు: {', '.join(missing[:4])}. " if missing else "చాలా బాగా వివరించారు! ")
            + (f"గమనించిన పొరపాటు: {', '.join(found_misconceptions)}." if found_misconceptions else "")
        )
        follow_up = f"తదుపరి ప్రశ్న: {payload.topic} లో '{missing[0]}' పాత్రను ఒక ఉదాహరణతో చెప్పగలరా?" if missing else f"{payload.topic} కు ఒక రోజువారీ ఉదాహరణ చెప్పండి."
    elif payload.language == "hi":
        fallback_fb = (
            f"आपकी व्याख्या में {payload.topic} की {len(matched)}/{len(expected_concepts)} मुख्य अवधारणाएँ शामिल हैं। "
            + (f"छूटे हुए बिंदु: {', '.join(missing[:4])}।" if missing else "बहुत अच्छी स्पष्ट व्याख्या!")
        )
        follow_up = f"अगला प्रश्न: {missing[0]} इस प्रक्रिया में कैसे मदद करता है?" if missing else "एक व्यावहारिक उदाहरण बताएं।"
    else:
        fallback_fb = (
            f"Your explanation covered {len(matched)} of {len(expected_concepts)} core concepts for {payload.topic}. "
            + (f"Key ideas to add: {', '.join(missing[:4])}. " if missing else "Strong conceptual coverage! ")
            + (f"Misconception flagged: {', '.join(found_misconceptions)}." if found_misconceptions else "")
        )
        follow_up = (
            f"Follow-up: How does '{missing[0]}' fit into {payload.topic}?"
            if missing
            else f"Follow-up: Can you give a concrete real-world example of {payload.topic}?"
        )

    llm_res = await ai_manager.generate(
        system_prompt=(
            f"Evaluate this student Teach-Back explanation on '{payload.topic}' in language '{payload.language}'. "
            "Do not reward fluent text if key science/math concepts are missing. Give encouraging, specific feedback."
        ),
        user_prompt=f"Explanation: {payload.learner_explanation}\nMissing concepts: {missing}\nDetected misconceptions: {found_misconceptions}",
        fallback_text=fallback_fb,
    )

    attempt = TeachBackAttempt(
        user_id=user_id,
        topic=payload.topic,
        language=payload.language,
        prompt_question=payload.prompt_question,
        learner_explanation=payload.learner_explanation,
        rubric_scores_json=json.dumps(rubric_scores),
        overall_score=overall_score,
        missing_points_json=json.dumps(missing),
        feedback=llm_res.text,
        follow_up_question=follow_up,
        ai_mode=llm_res.ai_mode,
    )
    db.add(attempt)

    # Update TopicMastery explanation component
    from app.services.adaptive_service import (
        build_mastery_evidence_summary,
        compute_mastery_confidence,
        compute_mastery_estimate,
        compute_shuhari_stage,
        derive_topic_knowledge_level,
        get_or_create_topic_mastery,
    )
    from app.services.engagement_service import award_xp_and_badges

    tm = get_or_create_topic_mastery(db, user_id=user_id, subject=payload.subject, topic=payload.topic)
    tm.explanation_score = round(overall_score / 100.0, 4)
    tm.estimated_mastery = compute_mastery_estimate(tm)
    tm.mastery_confidence = compute_mastery_confidence(tm)
    tm.knowledge_level = derive_topic_knowledge_level(tm)
    tm.evidence_summary = build_mastery_evidence_summary(tm)
    tm.last_assessed_at = datetime.now(timezone.utc)
    tm.shuhari_stage = compute_shuhari_stage(tm)

    xp = 25 if overall_score >= 60 else 15
    award_xp_and_badges(
        db,
        user_id=user_id,
        xp=xp,
        coins=5,
        reason=f"Completed Teach-Back for {payload.topic}",
        source_type="teach_back",
        badge_trigger="teach_back_star" if overall_score >= 70 else None,
        mission_code="explain_concept",
        mission_increment=1,
    )

    db.commit()
    db.refresh(attempt)
    return TeachBackResponse(
        attempt_id=attempt.id,
        topic=payload.topic,
        language=payload.language,
        overall_score=overall_score,
        rubric_scores=rubric_scores,
        missing_points=missing,
        misconceptions=found_misconceptions,
        feedback=llm_res.text,
        follow_up_question=follow_up,
        ai_mode=llm_res.ai_mode,  # type: ignore[arg-type]
        disclaimer="Automated Teach-Back feedback is an AI learning suggestion, not a formal high-stakes grade.",
        xp_awarded=xp,
    )


async def evaluate_descriptive_answer(payload: DescriptiveEvalRequest) -> DescriptiveEvalResponse:
    """Evaluate a descriptive answer with partial credit, missing concepts, and explicit AI-suggestion label."""
    concepts = payload.key_concepts or [
        w.lower() for w in re.findall(r"[A-Za-z]{4,}", payload.expected_answer)
    ][:6]
    _, expanded_ans = expand_cross_lingual_query(payload.student_answer)
    ans_text = " ".join(expanded_ans) + " " + payload.student_answer.lower()

    matched = [c for c in concepts if c.lower() in ans_text]
    missing = [c for c in concepts if c.lower() not in ans_text]
    ratio = round(len(matched) / max(1, len(concepts)), 3)
    suggested = round(payload.max_marks * ratio, 1)

    fallback_exp = (
        f"Matched {len(matched)}/{len(concepts)} expected key concepts. "
        + (f"Include {', '.join(missing)} for full credit." if missing else "All key concepts addressed.")
    )
    llm_res = await ai_manager.generate(
        system_prompt="Provide constructive partial-credit feedback comparing student answer to expected rubric.",
        user_prompt=f"Question: {payload.question_text}\nExpected: {payload.expected_answer}\nStudent: {payload.student_answer}",
        fallback_text=fallback_exp,
    )

    return DescriptiveEvalResponse(
        ai_suggested_score=suggested,
        max_marks=payload.max_marks,
        partial_credit_ratio=ratio,
        matched_concepts=matched,
        missing_concepts=missing,
        explanation=llm_res.text,
        model_answer=payload.expected_answer,
        revision_recommendation=f"Review key terms in {payload.topic}: {', '.join(missing[:3])}" if missing else f"Great work on {payload.topic}!",
        ai_mode=llm_res.ai_mode,  # type: ignore[arg-type]
        notice="AI-generated suggested score for formative feedback only; teachers can review and override.",
    )
