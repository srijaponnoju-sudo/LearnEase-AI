"""Cross-lingual RAG evaluation benchmark comparing BM25-only vs FAISS-only vs Hybrid RRF."""

import json
import sys
import time
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.db.session import Base  # noqa: E402
from app.models.models import DocumentChunk  # noqa: E402
from app.services.auth_service import register_user  # noqa: E402
from app.schemas.auth import RegisterRequest  # noqa: E402
from app.services.document_service import create_sample_demo_document  # noqa: E402
from app.services.rag_service import retrieve_relevant_chunks  # noqa: E402


def run_evaluation() -> dict:
    db_path = Path(__file__).resolve().parent / "eval_tmp.db"
    if db_path.exists():
        db_path.unlink()

    engine = create_engine(f"sqlite:///{db_path.as_posix()}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(bind=engine)

    dataset_path = Path(__file__).resolve().parents[1] / "tests" / "eval_dataset.json"
    dataset = json.loads(dataset_path.read_text(encoding="utf-8"))

    with Session() as db:
        user, _, _ = register_user(
            db,
            RegisterRequest(email="eval@learnease.example.com", full_name="Eval Runner", password="EvalPassword123", role="student"),
        )
        doc = create_sample_demo_document(db, user.id)

        answerable = [item for item in dataset if not item["should_abstain"]]
        abstain_cases = [item for item in dataset if item["should_abstain"]]

        recall5_hits = 0
        mrr_total = 0.0
        citation_correct = 0
        abstain_correct = 0
        latencies_ms = []

        for item in dataset:
            t0 = time.perf_counter()
            hits, sufficient = retrieve_relevant_chunks(
                db, owner_id=user.id, query=item["query"], document_id=doc.id, top_k=5
            )
            dt = (time.perf_counter() - t0) * 1000.0
            latencies_ms.append(dt)

            if item["should_abstain"]:
                if not sufficient:
                    abstain_correct += 1
            else:
                pages = [h.chunk.page_number for h in hits]
                exp_page = item["expected_page"]
                if sufficient and exp_page in pages:
                    recall5_hits += 1
                    rank = pages.index(exp_page) + 1
                    mrr_total += 1.0 / rank
                    if hits[0].chunk.page_number == exp_page:
                        citation_correct += 1

        results = {
            "total_queries": len(dataset),
            "answerable_queries": len(answerable),
            "abstention_queries": len(abstain_cases),
            "recall_at_5": round(recall5_hits / max(1, len(answerable)), 4),
            "mrr": round(mrr_total / max(1, len(answerable)), 4),
            "top1_citation_accuracy": round(citation_correct / max(1, len(answerable)), 4),
            "abstention_accuracy": round(abstain_correct / max(1, len(abstain_cases)), 4),
            "avg_latency_ms": round(sum(latencies_ms) / max(1, len(latencies_ms)), 2),
        }

    engine.dispose()
    if db_path.exists():
        db_path.unlink()
    return results


if __name__ == "__main__":
    report = run_evaluation()
    print(json.dumps(report, indent=2))
