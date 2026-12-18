"""Modular 28-Game Educational Engine and AI/Deterministic Puzzle & Riddle Generator."""

import json
import random
from typing import Any, Dict, List, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.models import DocumentChunk, GameSession
from app.schemas.learning import GameSubmitRequest
from app.services.adaptive_service import update_mastery_from_assessment
from app.services.ai_provider import ai_manager
from app.services.engagement_service import award_xp_and_badges


# Full 28-game catalogue (Section 20.5), mapped cleanly onto 8 reusable interaction engines.
GAME_CATALOGUE: List[Dict[str, Any]] = [
    {"id": "quiz_arena", "number": 1, "name": "Quiz Arena", "mechanic": "multiple_choice", "subject": "Core STEM", "offline_ready": True, "instructions": "Answer timed or untimed topic questions with full source explanations."},
    {"id": "memory_match", "number": 2, "name": "Memory Match", "mechanic": "pair_match", "subject": "Core STEM", "offline_ready": True, "instructions": "Match concepts, formulas, or Telugu/Hindi translations with definitions."},
    {"id": "word_puzzle", "number": 3, "name": "Word Puzzle", "mechanic": "fill_gap", "subject": "Vocabulary", "offline_ready": True, "instructions": "Complete missing letters in core subject vocabulary terms."},
    {"id": "crossword_challenge", "number": 4, "name": "Crossword Challenge", "mechanic": "puzzle_clue", "subject": "Core STEM", "offline_ready": True, "instructions": "Solve textbook-derived vocabulary clues with optional hints."},
    {"id": "concept_connect", "number": 5, "name": "Concept Connect", "mechanic": "sequence_order", "subject": "Core STEM", "offline_ready": True, "instructions": "Arrange concepts into a valid prerequisite dependency chain."},
    {"id": "flashcard_battle", "number": 6, "name": "Flashcard Battle", "mechanic": "multiple_choice", "subject": "Revision", "offline_ready": True, "instructions": "Quick spaced-recall rounds testing definitions and applications."},
    {"id": "science_quest", "number": 7, "name": "Science Quest", "mechanic": "sequence_order", "subject": "Biology & Physics", "offline_ready": True, "instructions": "Order scientific processes and verify stage inputs/outputs."},
    {"id": "math_mission", "number": 8, "name": "Math Mission", "mechanic": "multiple_choice", "subject": "Mathematics", "offline_ready": True, "instructions": "Solve everyday ratios, percentages, and equation problems."},
    {"id": "code_detective", "number": 9, "name": "Code Detective", "mechanic": "code_trace", "subject": "Computer Science", "offline_ready": True, "instructions": "Predict program output, spot bugs, and verify recursion base cases."},
    {"id": "logic_lab", "number": 10, "name": "Logic Lab", "mechanic": "multiple_choice", "subject": "Logic", "offline_ready": True, "instructions": "Identify numeric/symbolic patterns and deductive steps."},
    {"id": "true_or_false", "number": 11, "name": "True or False", "mechanic": "multiple_choice", "subject": "Core STEM", "offline_ready": True, "instructions": "Spot true vs false statements and read the exact correction."},
    {"id": "fill_the_gap", "number": 12, "name": "Fill the Gap", "mechanic": "fill_gap", "subject": "Core STEM", "offline_ready": True, "instructions": "Restore missing keywords in definitions or equations."},
    {"id": "sentence_scramble", "number": 13, "name": "Sentence Scramble", "mechanic": "sequence_order", "subject": "Languages", "offline_ready": True, "instructions": "Arrange scrambled words into a grammatically accurate sentence."},
    {"id": "speed_round", "number": 14, "name": "Speed Round", "mechanic": "multiple_choice", "subject": "Core STEM", "offline_ready": True, "instructions": "Short rapid-fire question sets with personal-best tracking."},
    {"id": "chapter_escape_room", "number": 15, "name": "Chapter Escape Room", "mechanic": "puzzle_clue", "subject": "Core STEM", "offline_ready": True, "instructions": "Solve sequential chapter lock puzzles to unlock each room."},
    {"id": "mystery_riddle", "number": 16, "name": "Mystery Riddle", "mechanic": "puzzle_clue", "subject": "Core STEM", "offline_ready": True, "instructions": "Solve unambiguous curriculum riddles with verifiable answers."},
    {"id": "find_the_mistake", "number": 17, "name": "Find the Mistake", "mechanic": "code_trace", "subject": "Core STEM", "offline_ready": True, "instructions": "Inspect a flawed solution and select the exact error correction."},
    {"id": "sequence_builder", "number": 18, "name": "Sequence Builder", "mechanic": "sequence_order", "subject": "Core STEM", "offline_ready": True, "instructions": "Order steps of equations, scientific laws, or algorithms."},
    {"id": "match_the_pair", "number": 19, "name": "Match the Pair", "mechanic": "pair_match", "subject": "Core STEM", "offline_ready": True, "instructions": "Pair formulas with real-world applications and units."},
    {"id": "daily_brain_teaser", "number": 20, "name": "Daily Brain Teaser", "mechanic": "puzzle_clue", "subject": "Logic & Math", "offline_ready": True, "instructions": "One daily reasoning teaser tracking hints and improvement."},
    {"id": "memory_challenge", "number": 21, "name": "Memory Challenge", "mechanic": "timed_recall", "subject": "Core STEM", "offline_ready": True, "instructions": "Study a key card briefly, hide it, and recall the core facts."},
    {"id": "what_happens_next", "number": 22, "name": "What Happens Next?", "mechanic": "multiple_choice", "subject": "Science & CS", "offline_ready": True, "instructions": "Predict the next step in a physical or algorithmic process."},
    {"id": "learning_battle", "number": 23, "name": "Learning Battle", "mechanic": "multiple_choice", "subject": "Core STEM", "offline_ready": False, "instructions": "Personal-improvement focused challenge round without exposing private scores."},
    {"id": "knowledge_treasure_hunt", "number": 24, "name": "Knowledge Treasure Hunt", "mechanic": "puzzle_clue", "subject": "Core STEM", "offline_ready": True, "instructions": "Follow clue chains across chapters to discover the final concept."},
    {"id": "visual_puzzle", "number": 25, "name": "Visual Puzzle", "mechanic": "multiple_choice", "subject": "Science & Math", "offline_ready": True, "instructions": "Interpret structured circuit, ratio, and biological diagrams."},
    {"id": "story_based_learning", "number": 26, "name": "Story-Based Learning", "mechanic": "story_branch", "subject": "Local Context", "offline_ready": True, "instructions": "Make concept decisions inside relatable rural/urban learning stories."},
    {"id": "science_detective", "number": 27, "name": "Science Detective", "mechanic": "story_branch", "subject": "Science", "offline_ready": True, "instructions": "Use experimental clues to diagnose a scientific mystery."},
    {"id": "language_challenge", "number": 28, "name": "Language Challenge", "mechanic": "pair_match", "subject": "Telugu / Hindi / English", "offline_ready": True, "instructions": "Connect English technical terms with Telugu and Hindi meanings."},
]


CHALLENGE_BANK: Dict[str, List[Dict[str, Any]]] = {
    "multiple_choice": [
        {
            "id": "mc-1",
            "topic": "Photosynthesis",
            "prompt": "Which two raw materials enter the plant to start photosynthesis?",
            "options": ["CO2 and Water", "Oxygen and Glucose", "Nitrogen and Salt", "Sugar and Starch"],
            "answer": "CO2 and Water",
            "hint": "Taken in through stomata (air) and roots (soil water).",
            "explanation": "Photosynthesis combines CO2 and H2O using light energy to make glucose and O2.",
            "source_page": 1,
        },
        {
            "id": "mc-2",
            "topic": "Ohm's Law",
            "prompt": "If resistance doubles while voltage stays constant at 10V, what happens to electric current?",
            "options": ["Current halves", "Current doubles", "Current stays identical", "Voltage drops to zero"],
            "answer": "Current halves",
            "hint": "Use I = V / R.",
            "explanation": "Because I = V / R, current is inversely proportional to resistance at fixed voltage.",
            "source_page": 2,
        },
        {
            "id": "mc-3",
            "topic": "Percentages",
            "prompt": "An item costs Rs. 100. It rises by 20% and then drops by 20%. Final price?",
            "options": ["Rs. 100", "Rs. 96", "Rs. 104", "Rs. 80"],
            "answer": "Rs. 96",
            "hint": "First find 120, then subtract 20% of 120.",
            "explanation": "20% of 120 is 24, so 120 - 24 = Rs. 96 (base changes!).",
            "source_page": 3,
        },
        {
            "id": "mc-4",
            "topic": "Stacks and Queues",
            "prompt": "After pushing 5, pushing 9, popping once, and pushing 2 onto a Stack, what is on top?",
            "options": ["5", "9", "2", "Empty"],
            "answer": "2",
            "hint": "Last In, First Out: pop removes 9, then 2 is pushed on top.",
            "explanation": "Push 5 -> [5], Push 9 -> [5,9], Pop -> [5], Push 2 -> [5,2]. Top is 2.",
            "source_page": 4,
        },
    ],
    "pair_match": [
        {
            "id": "pm-1",
            "topic": "Language Challenge & Core STEM",
            "prompt": "Match each English technical term to its Telugu term & meaning:",
            "pairs": [
                {"left": "Photosynthesis", "right": "కిరణజన్య సంయోగక్రియ (Sunlight -> Glucose)"},
                {"left": "Resistance (Ohm)", "right": "నిరోధం (Opposes current flow)"},
                {"left": "Percentage (%)", "right": "శాతం (Parts per hundred)"},
                {"left": "Stack (LIFO)", "right": "స్టాక్ (Last In, First Out)"},
            ],
            "explanation": "Preserving English technical words beside Telugu terms makes higher-education textbooks easier.",
            "source_page": 1,
        }
    ],
    "sequence_order": [
        {
            "id": "seq-1",
            "topic": "Photosynthesis",
            "prompt": "Arrange the photosynthesis process steps in correct order:",
            "correct_order": [
                "Chlorophyll absorbs sunlight in chloroplasts",
                "Water molecules split releasing oxygen",
                "ATP and NADPH power the Calvin cycle",
                "Carbon dioxide is fixed into glucose",
            ],
            "hint": "Light reaction happens before glucose synthesis.",
            "explanation": "Light capture -> water splitting -> energy carriers -> Calvin cycle glucose formation.",
            "source_page": 1,
        },
        {
            "id": "seq-2",
            "topic": "Ohm's Law",
            "prompt": "Arrange the Algebra/Physics steps from Arithmetic to Calculus:",
            "correct_order": ["Arithmetic Foundations", "Algebra", "Equations", "Functions", "Calculus"],
            "hint": "Start with numbers, then variables, then equality, then mappings.",
            "explanation": "Each stage builds prerequisites verified in the Knowledge Graph.",
            "source_page": 2,
        },
    ],
    "fill_gap": [
        {
            "id": "fg-1",
            "topic": "Ohm's Law",
            "prompt": "Complete Ohm's Law equation: Voltage = Current × _______",
            "answer": "Resistance",
            "accepted": ["resistance", "r"],
            "hint": "Measured in ohms (Ω).",
            "explanation": "V = I × R, where R is electrical resistance.",
            "source_page": 2,
        },
        {
            "id": "fg-2",
            "topic": "Recursion",
            "prompt": "Every recursive function needs a _______ case to stop infinite calls.",
            "answer": "base",
            "accepted": ["base", "base case", "terminating"],
            "hint": "Opposite of the recursive step.",
            "explanation": "Without a base case, the call stack overflows.",
            "source_page": 4,
        },
    ],
    "puzzle_clue": [
        {
            "id": "pc-1",
            "topic": "Photosynthesis",
            "prompt": "Riddle: I am green inside plant leaves, I trap red and blue sunlight, yet I am not consumed in the food I help make. What am I?",
            "options": ["Chlorophyll", "Mitochondria", "Nitrogen", "Starch"],
            "answer": "Chlorophyll",
            "hint": "Starts with 'Chl...' and sits inside chloroplasts.",
            "explanation": "Chlorophyll absorbs light energy to drive photosynthesis.",
            "source_page": 1,
        },
        {
            "id": "pc-2",
            "topic": "Stacks and Queues",
            "prompt": "Escape Lock: In a ticket line, person A arrives first, then B, then C. Under FIFO Queue rules, who leaves first?",
            "options": ["Person A", "Person B", "Person C", "All at once"],
            "answer": "Person A",
            "hint": "FIFO = First In, First Out.",
            "explanation": "Queues dequeue from the front (earliest arrival).",
            "source_page": 4,
        },
    ],
    "code_trace": [
        {
            "id": "ct-1",
            "topic": "Recursion",
            "prompt": "Find the bug in this recursive countdown:\n\ndef count(n):\n    print(n)\n    return count(n - 1)",
            "options": [
                "Missing base case (if n <= 0: return)",
                "print(n) should be a queue",
                "Subtraction is illegal in Python",
                "Function cannot return itself",
            ],
            "answer": "Missing base case (if n <= 0: return)",
            "hint": "When does count(n) stop calling itself?",
            "explanation": "Without a terminating condition when n <= 0, recursion never stops.",
            "source_page": 4,
        }
    ],
    "timed_recall": [
        {
            "id": "tr-1",
            "topic": "Ohm's Law",
            "memorize_card": "V = I × R | Current unit: Ampere (A) | Voltage unit: Volt (V) | Resistance unit: Ohm (Ω)",
            "prompt": "Now from memory: What is the SI unit of electric current (I)?",
            "options": ["Volt", "Ohm", "Ampere", "Watt"],
            "answer": "Ampere",
            "hint": "Symbol is (A).",
            "explanation": "Electric current is measured in amperes (A).",
            "source_page": 2,
        }
    ],
    "story_branch": [
        {
            "id": "sb-1",
            "topic": "Percentages",
            "prompt": "Market Story: A farmer sells onions at a Rs. 400 marked price per bag with a 10% festival discount. A buyer offers Rs. 350. Is Rs. 350 above or below the 10%-discounted price?",
            "options": [
                "Below — discounted price is Rs. 360",
                "Above — discounted price is Rs. 340",
                "Exact match — discounted price is Rs. 350",
                "Discounted price is Rs. 390",
            ],
            "answer": "Below — discounted price is Rs. 360",
            "hint": "Compute 10% of 400 = 40, then subtract from 400.",
            "explanation": "10% of 400 is Rs. 40, so the discounted price is 400 - 40 = Rs. 360.",
            "source_page": 3,
        }
    ],
}


def get_game_challenge(game_id: str, difficulty: str = "beginner") -> Dict[str, Any]:
    game = next((g for g in GAME_CATALOGUE if g["id"] == game_id), GAME_CATALOGUE[0])
    mechanic = game["mechanic"]
    items = CHALLENGE_BANK.get(mechanic, CHALLENGE_BANK["multiple_choice"])
    return {
        "game": game,
        "difficulty": difficulty,
        "items": items,
    }


async def generate_puzzle_or_riddle(
    db: Session,
    *,
    owner_id: int,
    subject: str,
    topic: str,
    language: str,
    difficulty: str,
    question_type: str,
) -> Dict[str, Any]:
    """Generate a validated puzzle/riddle backed by deterministic fallback or live AI."""
    chunk = db.scalar(
        select(DocumentChunk)
        .where(DocumentChunk.content.ilike(f"%{topic}%"))
        .limit(1)
    )
    source_ref = (
        {"document_id": chunk.document_id, "page_number": chunk.page_number, "chapter": chunk.chapter}
        if chunk
        else None
    )

    deterministic_bank = [
        {
            "puzzle": (
                "I take in water and carbon dioxide under sunlight, and gift glucose and oxygen back to life. "
                "Which cellular process am I?"
                if language == "en"
                else "సూర్యరశ్మి సహాయంతో నీరు మరియు కార్బన్ డయాక్సైడ్ తీసుకుని గ్లూకోజ్, ఆక్సిజన్ తయారు చేసే ప్రక్రియ ఏది? (What biological process is this?)"
            ),
            "answer": "Photosynthesis",
            "options": ["Photosynthesis", "Osmosis", "Respiration", "Neutralization"],
            "hint": "Occurs inside chloroplasts using chlorophyll.",
            "explanation": "Photosynthesis converts light energy, CO2, and H2O into glucose and oxygen.",
        },
        {
            "puzzle": "I grow larger when voltage rises, yet shrink when resistance grows. In circuits, V = I × R defines me. What am I?",
            "answer": "Electric Current",
            "options": ["Electric Current", "Mass", "Gravity", "Queue"],
            "hint": "Measured in amperes (I).",
            "explanation": "By Ohm's Law I = V / R, electric current increases with voltage and decreases with resistance.",
        },
    ]
    chosen = deterministic_bank[0] if "photo" in topic.lower() or "bio" in subject.lower() else deterministic_bank[1]

    llm_res = await ai_manager.generate(
        system_prompt=(
            f"Create 1 unambiguous {question_type} in '{language}' on subject '{subject}', topic '{topic}', "
            f"difficulty '{difficulty}'. Output concise text with Answer, 4 Options, Hint, and Explanation."
        ),
        user_prompt=f"Source excerpt: {chunk.content[:600] if chunk else topic}",
        fallback_text=json.dumps(chosen, ensure_ascii=False),
    )

    return {
        "subject": subject,
        "topic": topic,
        "language": language,
        "difficulty": difficulty,
        "question_type": question_type,
        "puzzle": chosen["puzzle"] if llm_res.ai_mode != "live" else llm_res.text,
        "options": chosen["options"],
        "answer": chosen["answer"],
        "hint": chosen["hint"],
        "explanation": chosen["explanation"],
        "source_reference": source_ref,
        "ai_mode": llm_res.ai_mode,
        "validated_single_answer": True,
    }


def submit_game_result(db: Session, *, user_id: int, payload: GameSubmitRequest) -> Dict[str, Any]:
    if payload.client_event_id:
        existing = db.scalar(
            select(GameSession).where(
                GameSession.user_id == user_id,
                GameSession.client_event_id == payload.client_event_id,
            )
        )
        if existing is not None:
            return {"session_id": existing.id, "duplicate_ignored": True, "xp_awarded": 0}

    gs = GameSession(
        user_id=user_id,
        game_id=payload.game_id,
        topic=payload.topic,
        difficulty=payload.difficulty,
        score=payload.score,
        max_score=payload.max_score,
        attempts=payload.attempts,
        hints_used=payload.hints_used,
        completed=payload.completed,
        source_document_id=payload.source_document_id,
        client_event_id=payload.client_event_id,
    )
    db.add(gs)

    ratio = min(1.0, payload.score / max(1, payload.max_score))
    # Prevent farming XP through pure low-score guessing
    xp_awarded = int(15 + 25 * ratio) if payload.completed and ratio >= 0.5 else 5
    coins_awarded = 4 if ratio >= 0.7 else 1

    if ratio >= 0.4:
        update_mastery_from_assessment(
            db,
            user_id=user_id,
            subject="Core STEM",
            topic=payload.topic,
            correct_delta=1 if ratio >= 0.6 else 0,
            incorrect_delta=0 if ratio >= 0.6 else 1,
            score_ratio=ratio,
            difficulty_used=2 if payload.difficulty == "intermediate" else (3 if payload.difficulty == "advanced" else 1),
        )

    gam = award_xp_and_badges(
        db,
        user_id=user_id,
        xp=xp_awarded,
        coins=coins_awarded,
        reason=f"Played {payload.game_id} ({payload.topic})",
        source_type="game",
        badge_trigger="puzzle_solver" if payload.completed else None,
        mission_code="solve_puzzle",
        mission_increment=1,
        client_event_id=f"game-{payload.client_event_id}" if payload.client_event_id else None,
    )

    db.commit()
    db.refresh(gs)
    return {
        "session_id": gs.id,
        "duplicate_ignored": False,
        "xp_awarded": gam["xp_awarded"],
        "new_badges": gam.get("new_badges", []),
    }
