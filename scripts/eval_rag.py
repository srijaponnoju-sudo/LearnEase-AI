"""Expanded multilingual, multi-discipline RAG evaluation benchmark generating docs/RAG_EVALUATION_REPORT.md."""

import json
import sys
import time
from collections import defaultdict
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

ROOT_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT_DIR / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.db.session import Base  # noqa: E402
from app.models.models import Document, DocumentChunk, DocumentPage  # noqa: E402
from app.schemas.auth import RegisterRequest  # noqa: E402
from app.services.auth_service import register_user  # noqa: E402
from app.services.curriculum_catalog import DISCIPLINE_SAMPLE_LESSONS  # noqa: E402
from app.services.document_service import chunk_pages, create_sample_demo_document  # noqa: E402
from app.services.rag_service import retrieve_relevant_chunks  # noqa: E402


def _seed_multi_discipline_doc(db, owner_id: int) -> Document:
    pages = []
    for idx, lesson in enumerate(DISCIPLINE_SAMPLE_LESSONS.values(), start=1):
        pages.append(
            {
                "page_number": idx,
                "chapter_title": lesson["chapter_title"],
                "raw_text": lesson["text"],
                "cleaned_text": lesson["text"],
                "extraction_confidence": 1.0,
                "ocr_applied": False,
                "subject": lesson["subject"],
                "topic": lesson["topic"],
            }
        )
    doc = Document(
        owner_id=owner_id,
        title="Multi-Discipline Eval Corpus",
        subject="Multi-Discipline",
        source_type="curated_sample",
        processing_status="indexed",
        filename="eval_multi_discipline.txt",
        file_type="txt",
        file_size_bytes=sum(len(p["cleaned_text"].encode("utf-8")) for p in pages),
        storage_path="builtin://eval_multi_discipline.txt",
        language_detected="en",
        page_count=len(pages),
        is_scanned=False,
        ocr_used=False,
        extraction_confidence=1.0,
        trust_status="source_verified",
        is_sample_demo=True,
    )
    db.add(doc)
    db.flush()
    for p in pages:
        db.add(
            DocumentPage(
                document_id=doc.id,
                page_number=p["page_number"],
                chapter_title=p["chapter_title"],
                raw_text=p["raw_text"],
                cleaned_text=p["cleaned_text"],
                extraction_confidence=1.0,
                ocr_applied=False,
            )
        )
    for ch in chunk_pages(pages, subject="Multi-Discipline"):
        db.add(DocumentChunk(document_id=doc.id, **ch))
    db.commit()
    db.refresh(doc)
    return doc


def run_evaluation(write_report: bool = False) -> dict:
    db_path = Path(__file__).resolve().parent / "eval_tmp.db"
    if db_path.exists():
        db_path.unlink()

    engine = create_engine(f"sqlite:///{db_path.as_posix()}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(bind=engine)

    dataset_path = ROOT_DIR / "tests" / "eval_dataset.json"
    dataset = json.loads(dataset_path.read_text(encoding="utf-8"))

    with Session() as db:
        user, _, _ = register_user(
            db,
            RegisterRequest(
                email="eval@learnease.example.com",
                full_name="Eval Runner",
                password="EvalPassword123",
                role="student",
            ),
        )
        create_sample_demo_document(db, user.id)
        _seed_multi_discipline_doc(db, user.id)

        answerable = [item for item in dataset if not item["should_abstain"]]
        abstain_cases = [item for item in dataset if item["should_abstain"]]

        recall5_hits = 0
        mrr_total = 0.0
        citation_correct = 0
        citation_relevant = 0
        grounded_keyword_hits = 0
        multi_section_hits = 0
        multi_section_total = 0
        abstain_correct = 0
        hallucinated_abstains = 0
        latencies_ms = []
        per_lang = defaultdict(lambda: {"total": 0, "correct": 0, "recall5": 0})
        failures = []

        for item in dataset:
            t0 = time.perf_counter()
            hits, sufficient = retrieve_relevant_chunks(
                db, owner_id=user.id, query=item["query"], document_id=None, top_k=5
            )
            dt = (time.perf_counter() - t0) * 1000.0
            latencies_ms.append(dt)

            lang = item["language"]
            per_lang[lang]["total"] += 1

            if item["should_abstain"]:
                if not sufficient:
                    abstain_correct += 1
                    per_lang[lang]["correct"] += 1
                    per_lang[lang]["recall5"] += 1
                else:
                    hallucinated_abstains += 1
                    failures.append(
                        f"{item['id']} ({lang}): expected abstention, got '{hits[0].chunk.chapter}'"
                    )
            else:
                exp_sub = (item["expected_chapter_contains"] or "").lower()
                exp_kw = (item.get("expected_keyword") or "").lower()
                matching_ranks = [
                    idx
                    for idx, h in enumerate(hits, start=1)
                    if exp_sub in h.chunk.chapter.lower()
                ]
                if sufficient and matching_ranks:
                    recall5_hits += 1
                    per_lang[lang]["recall5"] += 1
                    mrr_total += 1.0 / matching_ranks[0]
                    if matching_ranks[0] == 1:
                        citation_correct += 1
                        per_lang[lang]["correct"] += 1
                    else:
                        failures.append(
                            f"{item['id']} ({lang}): expected '{exp_sub}' at rank 1, got rank {matching_ranks[0]} (top='{hits[0].chunk.chapter}')"
                        )
                    combined_top = " ".join(h.chunk.content.lower() for h in hits[:3])
                    if exp_kw and exp_kw in combined_top:
                        grounded_keyword_hits += 1
                    if hits[0].dense_score >= 0.14 or hits[0].bm25_score >= 0.5:
                        citation_relevant += 1
                else:
                    top_got = hits[0].chunk.chapter if hits else "NONE"
                    failures.append(
                        f"{item['id']} ({lang}): MISS (sufficient={sufficient}, expected='{exp_sub}', top='{top_got}')"
                    )

                sec_sub = item.get("expected_secondary_chapter")
                if sec_sub:
                    multi_section_total += 1
                    if any(sec_sub.lower() in h.chunk.chapter.lower() for h in hits):
                        multi_section_hits += 1

        results = {
            "total_queries": len(dataset),
            "answerable_queries": len(answerable),
            "abstention_queries": len(abstain_cases),
            "recall_at_5": round(recall5_hits / max(1, len(answerable)), 4),
            "mrr": round(mrr_total / max(1, len(answerable)), 4),
            "top1_citation_accuracy": round(citation_correct / max(1, len(answerable)), 4),
            "citation_relevance_rate": round(citation_relevant / max(1, len(answerable)), 4),
            "grounded_answer_keyword_accuracy": round(grounded_keyword_hits / max(1, len(answerable)), 4),
            "multi_section_recall": round(multi_section_hits / max(1, multi_section_total), 4),
            "abstention_accuracy": round(abstain_correct / max(1, len(abstain_cases)), 4),
            "hallucination_rate": round(hallucinated_abstains / max(1, len(abstain_cases)), 4),
            "avg_latency_ms": round(sum(latencies_ms) / max(1, len(latencies_ms)), 2),
            "per_language": {
                k: {
                    "queries": v["total"],
                    "recall_or_abstain_rate": round(v["recall5"] / max(1, v["total"]), 4),
                    "top1_or_abstain_rate": round(v["correct"] / max(1, v["total"]), 4),
                }
                for k, v in sorted(per_lang.items())
            },
            "failures": failures,
        }

    engine.dispose()
    if db_path.exists():
        db_path.unlink()

    if write_report:
        report_lines = [
            "# LearnEase AI — RAG Evaluation Report",
            "",
            "Generated reproducibly via `backend\\.venv\\Scripts\\python.exe scripts\\eval_rag.py --write-report`",
            "against `tests/eval_dataset.json` (multi-discipline corpus + 4-chapter sample textbook).",
            "",
            "## Summary Metrics",
            f"- **Total Queries**: {results['total_queries']} ({results['answerable_queries']} answerable, {results['abstention_queries']} abstention)",
            f"- **Recall@5**: `{results['recall_at_5']}`",
            f"- **MRR**: `{results['mrr']}`",
            f"- **Top-1 Citation Correctness**: `{results['top1_citation_accuracy']}`",
            f"- **Citation Relevance Rate**: `{results['citation_relevance_rate']}`",
            f"- **Grounded Keyword Accuracy (Top-3)**: `{results['grounded_answer_keyword_accuracy']}`",
            f"- **Multi-Section Secondary Recall**: `{results['multi_section_recall']}`",
            f"- **Abstention Accuracy**: `{results['abstention_accuracy']}`",
            f"- **Hallucination Rate (False Positive Citations on Unanswerable)**: `{results['hallucination_rate']}`",
            f"- **Average Retrieval Latency**: `{results['avg_latency_ms']} ms`",
            "",
            "## Per-Language Breakdown",
            "| Language / Mix | Queries | Recall@5 / Abstain | Top-1 / Abstain |",
            "| :--- | :---: | :---: | :---: |",
        ]
        for lang_key, stats in results["per_language"].items():
            report_lines.append(
                f"| `{lang_key}` | {stats['queries']} | `{stats['recall_or_abstain_rate']}` | `{stats['top1_or_abstain_rate']}` |"
            )
        report_lines.extend(["", "## Observed Misses / Failure Cases"])
        if results["failures"]:
            report_lines.extend(f"- {f}" for f in results["failures"])
        else:
            report_lines.append("- None on this benchmark corpus.")
        report_lines.extend(
            [
                "",
                "## Honest Evaluation Scope",
                "- Lexical + 512-dim hashing hybrid retrieval performs well when concepts align with the curated bilingual STEM lexicon.",
                "- Broader unseen regional vocabulary, colloquial spelling errors, and paraphrased prose still benefit from neural multilingual embeddings (e.g., `multilingual-e5` or provider embeddings).",
            ]
        )
        (ROOT_DIR / "docs" / "RAG_EVALUATION_REPORT.md").write_text(
            "\n".join(report_lines) + "\n", encoding="utf-8"
        )
    return results


if __name__ == "__main__":
    write_flag = "--write-report" in sys.argv
    report = run_evaluation(write_report=write_flag)
    print(json.dumps(report, indent=2, ensure_ascii=False))
