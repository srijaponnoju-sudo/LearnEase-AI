"""Stage 9 Extensions: Coding Lab (safe sandbox), Science Lab (interactive simulations), and Exam & Career Prep."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.schemas.learning import AnswerSubmissionItem, AssessmentSubmitRequest
from app.services.agent.safe_verifier import run_python_safely
from app.services.curriculum_catalog import MULTI_FORMAT_QUESTION_BANK, get_questions_for_selection
from app.services.engagement_service import award_xp_and_badges
from app.services.evaluation_service import evaluate_assessment_submission

CODING_CHALLENGES: List[Dict[str, Any]] = [
    {
        "id": "sum_evens",
        "title": "Sum of Even Numbers",
        "difficulty": "beginner",
        "topic": "Python Loops",
        "prompt": "Write a function `sum_evens(nums)` that returns the sum of all even integers in the list `nums`.",
        "starter_code": "def sum_evens(nums):\n    total = 0\n    for n in nums:\n        if n % 2 == 0:\n            total += n\n    return total\n\nprint(sum_evens([1, 2, 3, 4, 6]))\n",
        "test_harness": (
            "assert sum_evens([1, 2, 3, 4, 6]) == 12\n"
            "assert sum_evens([1, 3, 5]) == 0\n"
            "assert sum_evens([]) == 0\n"
            "print('ALL_TESTS_PASSED')"
        ),
        "hint": "Use `n % 2 == 0` inside a `for` loop.",
    },
    {
        "id": "factorial_loop",
        "title": "Factorial Calculator",
        "difficulty": "beginner",
        "topic": "Recursion & Iteration",
        "prompt": "Write a function `factorial(n)` that returns `n!` for `n >= 0` (`factorial(0) == 1`).",
        "starter_code": "def factorial(n):\n    res = 1\n    for i in range(2, n + 1):\n        res *= i\n    return res\n\nprint(factorial(5))\n",
        "test_harness": (
            "assert factorial(0) == 1\n"
            "assert factorial(1) == 1\n"
            "assert factorial(5) == 120\n"
            "print('ALL_TESTS_PASSED')"
        ),
        "hint": "Start `res = 1` and multiply by every integer from `2` up to `n`.",
    },
    {
        "id": "linear_search",
        "title": "Linear Search Index",
        "difficulty": "intermediate",
        "topic": "Data Structures",
        "prompt": "Write a function `find_index(arr, target)` returning the first index of `target` in `arr`, or `-1` if absent.",
        "starter_code": "def find_index(arr, target):\n    for idx, val in enumerate(arr):\n        if val == target:\n            return idx\n    return -1\n\nprint(find_index([10, 20, 30], 20))\n",
        "test_harness": (
            "assert find_index([10, 20, 30], 20) == 1\n"
            "assert find_index([10, 20, 30], 99) == -1\n"
            "assert find_index([], 5) == -1\n"
            "print('ALL_TESTS_PASSED')"
        ),
        "hint": "Use `enumerate(arr)` to track both index and value.",
    },
    {
        "id": "reverse_words",
        "title": "Reverse Words in Sentence",
        "difficulty": "intermediate",
        "topic": "String Manipulation",
        "prompt": "Write a function `reverse_words(sentence)` that reverses the order of space-separated words.",
        "starter_code": "def reverse_words(sentence):\n    return ' '.join(sentence.split()[::-1])\n\nprint(reverse_words('Learn Ease AI'))\n",
        "test_harness": (
            "assert reverse_words('Learn Ease AI') == 'AI Ease Learn'\n"
            "assert reverse_words('hello') == 'hello'\n"
            "print('ALL_TESTS_PASSED')"
        ),
        "hint": "Split on whitespace with `.split()`, reverse the list, and join with `' '`.",
    },
]

SCIENCE_EXPERIMENTS: List[Dict[str, Any]] = [
    {
        "id": "ohm_law",
        "title": "Ohm's Law Circuit Simulator",
        "subject": "Physics",
        "formula": "I = V / R,  P = V * I",
        "description": "Explore how Voltage (V) and Resistance (Ohms) control Current (Amperes) and Electrical Power (Watts).",
        "params": [
            {"name": "voltage", "label": "Voltage (V)", "min": 1, "max": 240, "default": 12},
            {"name": "resistance", "label": "Resistance (Ω)", "min": 1, "max": 1000, "default": 4},
        ],
    },
    {
        "id": "newtons_second_law",
        "title": "Newton's Second Law Motion Lab",
        "subject": "Physics",
        "formula": "a = F / m",
        "description": "Observe how Net Force (Newtons) and Mass (kg) determine Acceleration (m/s^2).",
        "params": [
            {"name": "force", "label": "Force (N)", "min": 0, "max": 500, "default": 20},
            {"name": "mass", "label": "Mass (kg)", "min": 1, "max": 200, "default": 5},
        ],
    },
    {
        "id": "photosynthesis_stoichiometry",
        "title": "Photosynthesis Reaction Balancer",
        "subject": "Biology / Chemistry",
        "formula": "6 CO2 + 6 H2O -> C6H12O6 + 6 O2",
        "description": "Check atom conservation (Carbon, Hydrogen, Oxygen) for glucose synthesis.",
        "params": [
            {"name": "co2_molecules", "label": "CO2 Molecules", "min": 1, "max": 18, "default": 6},
            {"name": "h2o_molecules", "label": "H2O Molecules", "min": 1, "max": 18, "default": 6},
        ],
    },
]

EXAM_CAREER_TRACKS: List[Dict[str, Any]] = [
    {
        "id": "ssc_cbse_10",
        "title": "Class 10 Board Prep (SSC / CBSE)",
        "stage_id": "school_6_10",
        "subjects": ["Mathematics", "Physics", "Chemistry", "Biology"],
        "time_limit_minutes": 15,
        "career_skills": ["Core STEM Problem Solving", "Formula Accuracy", "Structured Answer Writing"],
    },
    {
        "id": "inter_mpc",
        "title": "Intermediate MPC / JEE Foundation",
        "stage_id": "intermediate",
        "subjects": ["Mathematics", "Physics", "Chemistry"],
        "time_limit_minutes": 20,
        "career_skills": ["Algebraic & Calculus Reasoning", "Mechanics & Electromagnetism", "Timed Accuracy"],
    },
    {
        "id": "diploma_poly",
        "title": "Diploma / Polytechnic Core Prep",
        "stage_id": "diploma",
        "subjects": ["Mathematics", "Digital Electronics", "Strength of Materials", "Programming"],
        "time_limit_minutes": 20,
        "career_skills": ["Applied Engineering Calculations", "Circuit Logic", "Technical Fundamentals"],
    },
    {
        "id": "btech_cse",
        "title": "B.Tech CSE & Technical Placement Prep",
        "stage_id": "btech",
        "subjects": ["Computer Science", "Database Management Systems", "Artificial Intelligence"],
        "time_limit_minutes": 20,
        "career_skills": ["Data Structures & Algorithms", "SQL & DBMS", "Python & Systems Thinking"],
    },
    {
        "id": "competitive_aptitude",
        "title": "Competitive Exams & Quantitative Aptitude",
        "stage_id": "school_6_10",
        "subjects": ["Mathematics", "English Grammar", "History", "Geography"],
        "time_limit_minutes": 15,
        "career_skills": ["Percentages & Ratios", "Grammar Precision", "General Awareness"],
    },
]


def run_coding_challenge(
    db: Session, *, user_id: int, code: str, challenge_id: Optional[str] = None
) -> Dict[str, Any]:
    """Run user Python code safely and optionally verify against a coding challenge's assertions."""
    base_res = run_python_safely(code)
    if base_res.get("blocked_reason") or not base_res.get("ok"):
        return {**base_res, "passed_tests": False, "xp_awarded": 0}

    if not challenge_id:
        return {**base_res, "passed_tests": True, "xp_awarded": 0}

    challenge = next((c for c in CODING_CHALLENGES if c["id"] == challenge_id), None)
    if challenge is None:
        return {**base_res, "passed_tests": False, "xp_awarded": 0, "stderr": f"Unknown challenge '{challenge_id}'."}

    combined = f"{code.rstrip()}\n\n{challenge['test_harness']}"
    test_res = run_python_safely(combined)
    passed = bool(test_res.get("ok") and "ALL_TESTS_PASSED" in (test_res.get("stdout") or ""))
    xp_awarded = 0
    if passed:
        award_xp_and_badges(
            db,
            user_id=user_id,
            xp=15,
            coins=3,
            reason=f"Solved Coding Lab challenge: {challenge['title']}",
            source_type="coding_lab",
            client_event_id=f"coding_lab:{user_id}:{challenge_id}",
        )
        db.commit()
        xp_awarded = 15

    return {
        "executed": test_res["executed"],
        "ok": test_res["ok"],
        "stdout": base_res.get("stdout", ""),
        "stderr": test_res.get("stderr", ""),
        "blocked_reason": test_res.get("blocked_reason"),
        "passed_tests": passed,
        "xp_awarded": xp_awarded,
    }


def simulate_science(experiment_id: str, params: Dict[str, float]) -> Dict[str, Any]:
    """Run deterministic, accurate physics/chemistry/biology simulation with screen-reader summary."""
    if experiment_id == "ohm_law":
        v = float(params.get("voltage", 12))
        r = max(0.1, float(params.get("resistance", 4)))
        current = round(v / r, 4)
        power = round(v * current, 4)
        return {
            "experiment_id": experiment_id,
            "outputs": {"current_amps": current, "power_watts": power},
            "step_by_step": [
                f"Given Voltage V = {v} V and Resistance R = {r} Ω.",
                f"Current I = V / R = {v} / {r} = {current} A.",
                f"Electrical Power P = V × I = {v} × {current} = {power} W.",
            ],
            "accessible_summary": (
                f"Ohm's Law simulation: With {v} volts across {r} ohms, current is {current} amperes and power is {power} watts."
            ),
        }

    if experiment_id == "newtons_second_law":
        f = float(params.get("force", 20))
        m = max(0.1, float(params.get("mass", 5)))
        acc = round(f / m, 4)
        return {
            "experiment_id": experiment_id,
            "outputs": {"acceleration_ms2": acc},
            "step_by_step": [
                f"Given Net Force F = {f} N and Mass m = {m} kg.",
                f"Acceleration a = F / m = {f} / {m} = {acc} m/s².",
            ],
            "accessible_summary": (
                f"Newton's Second Law simulation: A net force of {f} newtons on a {m} kilogram mass produces {acc} meters per second squared acceleration."
            ),
        }

    if experiment_id == "photosynthesis_stoichiometry":
        co2 = int(round(float(params.get("co2_molecules", 6))))
        h2o = int(round(float(params.get("h2o_molecules", 6))))
        glucose_possible = min(co2 // 6, h2o // 6)
        o2_released = glucose_possible * 6
        balanced = co2 == 6 and h2o == 6
        return {
            "experiment_id": experiment_id,
            "outputs": {
                "glucose_molecules": glucose_possible,
                "oxygen_molecules": o2_released,
                "is_exact_standard_balance": balanced,
            },
            "step_by_step": [
                f"Inputs provided: {co2} CO2 + {h2o} H2O.",
                "Standard balanced equation: 6 CO2 + 6 H2O -> 1 C6H12O6 (glucose) + 6 O2.",
                f"With your inputs, {glucose_possible} glucose molecule(s) and {o2_released} O2 molecule(s) can form.",
            ],
            "accessible_summary": (
                f"Photosynthesis stoichiometry: {co2} CO2 and {h2o} H2O yield {glucose_possible} glucose and {o2_released} oxygen molecules."
            ),
        }

    raise ValueError(f"Unknown science experiment '{experiment_id}'.")


def build_mock_exam(track_id: str) -> Dict[str, Any]:
    """Build a multi-topic timed mock exam for the selected exam/career track."""
    track = next((t for t in EXAM_CAREER_TRACKS if t["id"] == track_id), None)
    if track is None:
        raise ValueError(f"Unknown track '{track_id}'.")

    raw_qs = get_questions_for_selection(education_level_id=track["stage_id"])
    if not raw_qs:
        raw_qs = list(MULTI_FORMAT_QUESTION_BANK)

    public_qs = [
        {
            "question_id": q["question_id"],
            "subject": q["subject"],
            "topic": q["topic"],
            "difficulty": q.get("difficulty", 1),
            "question_type": q.get("question_type", "mcq"),
            "question_text": q["question_text"],
            "options": q.get("options", []),
            "hint": q.get("hint", ""),
        }
        for q in raw_qs[:8]
    ]
    return {
        "track": track,
        "time_limit_minutes": track["time_limit_minutes"],
        "questions": public_qs,
    }


def grade_mock_exam(
    db: Session, *, user_id: int, track_id: str, answers: Dict[str, str]
) -> Dict[str, Any]:
    """Grade a submitted mock exam, compute topic-wise breakdown, and persist real mastery."""
    track = next((t for t in EXAM_CAREER_TRACKS if t["id"] == track_id), None)
    if track is None:
        raise ValueError(f"Unknown track '{track_id}'.")

    q_map = {q["question_id"]: q for q in MULTI_FORMAT_QUESTION_BANK}
    sub_items: List[AnswerSubmissionItem] = []
    topic_stats: Dict[str, Dict[str, int]] = {}

    for qid, student_ans in answers.items():
        q = q_map.get(qid)
        if q is None:
            continue
        expected = str(q["expected_answer"])
        is_ok = str(student_ans).strip().lower() == expected.strip().lower()
        t_bucket = topic_stats.setdefault(q["topic"], {"correct": 0, "total": 0})
        t_bucket["total"] += 1
        if is_ok:
            t_bucket["correct"] += 1
        sub_items.append(
            AnswerSubmissionItem(
                question_id=qid,
                topic=q["topic"],
                question_text=q["question_text"],
                student_answer=str(student_ans),
                expected_answer=expected,
                question_type=q.get("question_type", "mcq"),
            )
        )

    if not sub_items:
        raise ValueError("No valid mock-exam answers submitted.")

    eval_res = evaluate_assessment_submission(
        db,
        user_id=user_id,
        payload=AssessmentSubmitRequest(
            assessment_type="post_test",
            subject=track["subjects"][0],
            topic=sub_items[0].topic,
            difficulty=2,
            answers=sub_items,
        ),
    )

    topic_breakdown = [
        {
            "topic": t_name,
            "correct": st["correct"],
            "total": st["total"],
            "score_pct": round((st["correct"] / max(1, st["total"])) * 100.0, 1),
        }
        for t_name, st in topic_stats.items()
    ]
    total_correct = sum(st["correct"] for st in topic_stats.values())
    total_qs = sum(st["total"] for st in topic_stats.values())
    overall_pct = round((total_correct / max(1, total_qs)) * 100.0, 1)

    return {
        "track_id": track_id,
        "overall_pct": overall_pct,
        "total_correct": total_correct,
        "total_questions": total_qs,
        "topic_breakdown": topic_breakdown,
        "xp_awarded": eval_res.xp_awarded,
        "career_skills": track["career_skills"],
    }
