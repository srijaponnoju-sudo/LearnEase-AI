# Multilingual Evaluation Summary (`en`, `te`, `hi`, `mixed_te_en`, `mixed_hi_en`)

- **24-Query Cross-Lingual RAG Benchmark** (`scripts/eval_rag.py --write-report`): Full per-language metrics in [`docs/RAG_EVALUATION_REPORT.md`](RAG_EVALUATION_REPORT.md).
- **10-Category Comprehensive Evaluation** (`scripts/eval_comprehensive.py`): Full category breakdown and 4-point human-review rubric in [`docs/COMPREHENSIVE_EVALUATION_REPORT.md`](COMPREHENSIVE_EVALUATION_REPORT.md).
- **Multilingual Document & OCR Processing** (`backend/tests/test_ocr_multilingual.py`): Digital English PDFs, Telugu UTF-8, and Hindi UTF-8 text parse cleanly with `raw_text` and normalized `cleaned_text` preserved separately. Local Windows Tesseract currently has `eng` and `osd` only; scanned Telugu/Hindi uploads emit honest missing-pack warnings and support manual correction.
