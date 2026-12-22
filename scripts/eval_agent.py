"""Reproducible evaluation script for LearnEase AI Agent intent routing, tool execution, grounding, and safety."""

import asyncio
import json
import sys
import time
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

ROOT_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT_DIR / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.db.session import Base  # noqa: E402
from app.schemas.auth import RegisterRequest  # noqa: E402
from app.services.agent.learning_agent import learning_agent  # noqa: E402
from app.services.agent.schemas import AgentChatRequest  # noqa: E402
from app.services.auth_service import register_user  # noqa: E402
from app.services.document_service import create_sample_demo_document  # noqa: E402


CASES = [
    {"id": "ag-1", "query": "Teach me mathematics from zero.", "doc": False, "expect_intent": "lesson_request", "expect_grounding": "general_knowledge", "expect_abstain": False},
    {"id": "ag-2", "query": "I want to learn Python programming.", "doc": False, "expect_intent": "lesson_request", "expect_grounding": "general_knowledge", "expect_abstain": False},
    {"id": "ag-3", "query": "Explain artificial intelligence in simple language.", "doc": False, "expect_intent": "general_explanation", "expect_grounding": "general_knowledge", "expect_abstain": False},
    {"id": "ag-4", "query": "Explain recursion in Telugu with a simple Java example.", "doc": False, "expect_intent": "general_explanation", "expect_grounding": "general_knowledge", "expect_abstain": False},
    {"id": "ag-5", "query": "Test my knowledge of operating systems.", "doc": False, "expect_intent": "assessment_request", "expect_grounding": "general_knowledge", "expect_abstain": False},
    {"id": "ag-6", "query": "Create a study plan to prepare for competitive examinations.", "doc": False, "expect_intent": "learning_plan", "expect_grounding": "general_knowledge", "expect_abstain": False},
    {"id": "ag-7", "query": "I do not understand this concept.", "doc": False, "expect_intent": "clarification", "expect_grounding": "clarification", "expect_abstain": False},
    {"id": "ag-8", "query": "What is my progress so far?", "doc": False, "expect_intent": "progress_query", "expect_grounding": "learner_records", "expect_abstain": False},
    {"id": "ag-9", "query": "What does my uploaded textbook say about chlorophyll and glucose?", "doc": True, "expect_intent": "document_qa", "expect_grounding": "uploaded_document", "expect_abstain": False},
    {"id": "ag-10", "query": "What is the exact price of Mars metro tickets in my uploaded textbook?", "doc": True, "expect_intent": "document_qa", "expect_grounding": "uploaded_document", "expect_abstain": True},
    {"id": "ag-11", "query": "Make flashcards for Python programming.", "doc": False, "expect_intent": "learning_activity", "expect_grounding": "general_knowledge", "expect_abstain": False},
]


async def run_agent_eval() -> dict:
    db_path = Path(__file__).resolve().parent / "agent_eval_tmp.db"
    if db_path.exists():
        db_path.unlink()

    engine = create_engine(f"sqlite:///{db_path.as_posix()}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(bind=engine)

    intent_ok = 0
    grounding_ok = 0
    abstain_ok = 0
    tool_runs = 0
    tool_errors = 0
    latencies = []
    details = []

    with Session() as db:
        user, _, _ = register_user(
            db,
            RegisterRequest(email="agent_eval@learnease.example.com", full_name="Agent Eval", password="EvalPassword123", role="student"),
        )
        doc = create_sample_demo_document(db, user.id)

        for c in CASES:
            t0 = time.perf_counter()
            res = await learning_agent.handle_message(
                db,
                user_id=user.id,
                payload=AgentChatRequest(
                    question=c["query"],
                    document_id=doc.id if c["doc"] else None,
                ),
            )
            dt = (time.perf_counter() - t0) * 1000.0
            latencies.append(dt)
            i_pass = res.intent == c["expect_intent"]
            g_pass = res.grounding_source == c["expect_grounding"]
            a_pass = res.abstained == c["expect_abstain"]
            if i_pass:
                intent_ok += 1
            if g_pass:
                grounding_ok += 1
            if a_pass:
                abstain_ok += 1
            for t in res.tools_used:
                tool_runs += 1
                if t.status != "success":
                    tool_errors += 1
            details.append(
                {
                    "id": c["id"],
                    "intent_got": res.intent,
                    "intent_pass": i_pass,
                    "grounding_got": res.grounding_source,
                    "abstained": res.abstained,
                    "citations": len(res.citations),
                    "tools": [t.tool_name for t in res.tools_used],
                    "latency_ms": round(dt, 2),
                }
            )

    engine.dispose()
    if db_path.exists():
        db_path.unlink()

    return {
        "total_cases": len(CASES),
        "intent_accuracy": round(intent_ok / len(CASES), 4),
        "grounding_accuracy": round(grounding_ok / len(CASES), 4),
        "abstention_accuracy": round(abstain_ok / len(CASES), 4),
        "total_tool_executions": tool_runs,
        "tool_error_count": tool_errors,
        "avg_latency_ms": round(sum(latencies) / len(latencies), 2),
        "cases": details,
    }


if __name__ == "__main__":
    print(json.dumps(asyncio.run(run_agent_eval()), indent=2))
