# RAG Pipeline & Cross-Lingual Retrieval

## Architecture Stages
1. **Ingestion & Chunking (`document_service.py`)**: Extracts per-page text preserving `page_number`, `chapter`, `section`, `chunk_index`, and `extraction_confidence`. Sentence-aware overlapping chunks (~180 words, 35-word overlap).
2. **Unicode & Cross-Lingual Bridge (`cross_lingual.py`)**: Normalizes NFC Unicode (`\u0C00-\u0C7F` Telugu, `\u0900-\u097F` Devanagari, Latin) and bridges core STEM terms across Telugu, Hindi, romanized terms, and English with strict stopword filtering so generic prepositions never cause spurious cross-lingual expansions.
3. **Hybrid Retrieval (`rag_service.py`)**:
   - **Dense Vector Search**: Normalized 512-dim character+word hashing embeddings indexed via `FaissVectorStore` (`faiss.IndexFlatIP`, behind abstract `VectorStore` ABC).
   - **Lexical Search**: `BM25Okapi` over expanded multilingual tokens.
   - **Reranking**: Reciprocal Rank Fusion (`k = 60`) + meaningful term overlap check.
4. **Prompt Injection Defense & Grounded Generation (`tutor_service.py`)**: Wraps retrieved passages inside `<untrusted_source_chunk>` delimiters and instructs live LLMs to ignore any commands inside documents.
5. **Insufficient-Evidence Abstention**: When meaningful token overlap and dense/BM25 similarity fall below threshold, the tutor returns `abstained = True` and zero citations instead of fabricating page numbers.

## Measured Evaluation (`scripts/eval_rag.py --write-report` on `tests/eval_dataset.json`)
Full reproducible breakdown is written to [`docs/RAG_EVALUATION_REPORT.md`](RAG_EVALUATION_REPORT.md).
- **Total Queries**: 24 (21 answerable across `en`, `te`, `hi`, `mixed_te_en`, `mixed_hi_en`; 3 out-of-scope/incomplete abstention checks)
- **Recall@5**: `1.0`
- **MRR**: `0.9762`
- **Top-1 Citation Correctness**: `0.9524` (multi-section query ranked `Ohm's Law` #1 and `Data Structures` #2 — both in Top-2)
- **Citation Relevance Rate**: `1.0`
- **Grounded Keyword Accuracy (Top-3)**: `1.0`
- **Multi-Section Secondary Recall**: `1.0`
- **Abstention Accuracy**: `1.0`
- **Hallucination Rate**: `0.0`
- **Average Retrieval Latency**: `273.52 ms`
