# LearnEase AI — RAG Evaluation Report

Generated reproducibly via `backend\.venv\Scripts\python.exe scripts\eval_rag.py --write-report`
against `tests/eval_dataset.json` (multi-discipline corpus + 4-chapter sample textbook).

## Summary Metrics
- **Total Queries**: 24 (21 answerable, 3 abstention)
- **Recall@5**: `1.0`
- **MRR**: `0.9762`
- **Top-1 Citation Correctness**: `0.9524`
- **Citation Relevance Rate**: `1.0`
- **Grounded Keyword Accuracy (Top-3)**: `1.0`
- **Multi-Section Secondary Recall**: `1.0`
- **Abstention Accuracy**: `1.0`
- **Hallucination Rate (False Positive Citations on Unanswerable)**: `0.0`
- **Average Retrieval Latency**: `273.52 ms`

## Per-Language Breakdown
| Language / Mix | Queries | Recall@5 / Abstain | Top-1 / Abstain |
| :--- | :---: | :---: | :---: |
| `en` | 8 | `1.0` | `0.875` |
| `hi` | 5 | `1.0` | `1.0` |
| `mixed_hi_en` | 3 | `1.0` | `1.0` |
| `mixed_te_en` | 3 | `1.0` | `1.0` |
| `te` | 5 | `1.0` | `1.0` |

## Observed Misses / Failure Cases
- eval-multi-section-1 (en): expected 'data structures' at rank 1, got rank 2 (top='Chapter 2: Electricity & Ohm's Law (Sample Demo)')

## Honest Evaluation Scope
- Lexical + 512-dim hashing hybrid retrieval performs well when concepts align with the curated bilingual STEM lexicon.
- Broader unseen regional vocabulary, colloquial spelling errors, and paraphrased prose still benefit from neural multilingual embeddings (e.g., `multilingual-e5` or provider embeddings).
