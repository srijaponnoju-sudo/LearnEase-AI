"""Document upload validation, parsing, OCR detection/fallback, and semantic chunking."""

import os
import re
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import pymupdf
import pytesseract
from docx import Document as DocxDocument
from fastapi import HTTPException, UploadFile, status
from PIL import Image
from pptx import Presentation
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.models import Document, DocumentChunk, DocumentPage
from app.services.cross_lingual import detect_script_language, normalize_text, tokenize_multilingual


ALLOWED_EXTENSIONS = {".pdf", ".pptx", ".ppt", ".docx", ".txt", ".md", ".png", ".jpg", ".jpeg", ".webp"}


def get_ocr_capabilities() -> Dict[str, Any]:
    """Inspect Tesseract binary and installed tessdata language packs honestly, with clear installation instructions."""
    settings = get_settings()
    cmd = settings.tesseract_cmd
    if cmd and Path(cmd).exists():
        pytesseract.pytesseract.tesseract_cmd = cmd
    install_guide = {
        "windows": "Download tel.traineddata and hin.traineddata from github.com/tesseract-ocr/tessdata_fast into C:\\Program Files\\Tesseract-OCR\\tessdata\\",
        "linux": "Run: sudo apt-get install tesseract-ocr-tel tesseract-ocr-hin tesseract-ocr-eng",
    }
    try:
        langs = pytesseract.get_languages(config="")
        missing = [code for code in ("eng", "tel", "hin") if code not in langs]
        note = (
            "All English, Telugu, and Hindi OCR language packs are available."
            if not missing
            else f"Missing offline OCR language pack(s): {', '.join(missing)}. Text uploads still work, or edit extracted pages manually."
        )
        return {
            "tesseract_available": True,
            "installed_languages": langs,
            "missing_languages": missing,
            "supports_english": "eng" in langs,
            "supports_telugu": "tel" in langs,
            "supports_hindi": "hin" in langs,
            "install_instructions": install_guide,
            "status_note": note,
        }
    except Exception:  # noqa: BLE001
        return {
            "tesseract_available": False,
            "installed_languages": [],
            "missing_languages": ["eng", "tel", "hin"],
            "supports_english": False,
            "supports_telugu": False,
            "supports_hindi": False,
            "install_instructions": install_guide,
            "status_note": "Tesseract OCR binary not detected. Digital PDF/DOCX/PPTX/TXT parsing still works; scanned uploads enter manual review fallback.",
        }


def _detect_chapter_heading(text: str, current_chapter: str) -> str:
    for line in text.splitlines()[:10]:
        stripped = line.strip()
        if re.match(r"^(chapter|unit|lesson|module)\s+\d+[:.\-\s]*.*$", stripped, re.IGNORECASE):
            return stripped[:200]
        if re.match(r"^#{1,3}\s+.+$", stripped):
            return stripped.lstrip("# ").strip()[:200]
    return current_chapter


def _detect_section(text: str) -> str:
    for line in text.splitlines():
        stripped = line.strip()
        if re.match(r"^(section\s+\d+(\.\d+)*|\d+\.\d+)\s+.+$", stripped, re.IGNORECASE):
            return stripped[:200]
    return "General"


def _run_ocr_on_image(image: Image.Image, preferred_lang: str) -> Tuple[str, float, Optional[str]]:
    caps = get_ocr_capabilities()
    if not caps["tesseract_available"]:
        return (
            "",
            0.0,
            "Tesseract OCR binary was not found on this machine. Please review or enter text manually.",
        )

    warnings: List[str] = []
    lang_parts = []
    if caps["supports_english"]:
        lang_parts.append("eng")
    if preferred_lang == "te":
        if caps["supports_telugu"]:
            lang_parts.append("tel")
        else:
            warnings.append("Telugu OCR language pack (tel.traineddata) is not installed; used English OCR only.")
    elif preferred_lang == "hi":
        if caps["supports_hindi"]:
            lang_parts.append("hin")
        else:
            warnings.append("Hindi OCR language pack (hin.traineddata) is not installed; used English OCR only.")

    lang_arg = "+".join(lang_parts) if lang_parts else "eng"
    gray = image.convert("L")
    try:
        data = pytesseract.image_to_data(gray, lang=lang_arg, output_type=pytesseract.Output.DICT)
        confs = []
        for conf in data.get("conf", []):
            try:
                c = float(conf)
                if c >= 0:
                    confs.append(c / 100.0)
            except (TypeError, ValueError):
                pass
        raw_text = pytesseract.image_to_string(gray, lang=lang_arg)
    except Exception as exc:  # noqa: BLE001
        return (
            "",
            0.0,
            f"OCR execution failed cleanly ({type(exc).__name__}). Use manual page correction or install missing tessdata packs.",
        )

    avg_conf = round(sum(confs) / len(confs), 3) if confs else (0.5 if raw_text.strip() else 0.0)
    if avg_conf < 0.65:
        warnings.append(
            f"OCR extraction confidence is low ({avg_conf:.0%}). Please preview and correct extracted page text before generating study guides."
        )
    return raw_text, avg_conf, (" ".join(warnings) if warnings else None)


def _extract_pages_from_file(
    file_path: Path, ext: str, preferred_lang: str
) -> Tuple[List[Dict[str, Any]], bool, bool, Optional[str], float]:
    """Extract page-level text and metadata across PDF, PPTX, DOCX, TXT/MD, and images."""
    pages: List[Dict[str, Any]] = []
    is_scanned = False
    ocr_used = False
    warnings: List[str] = []
    current_chapter = "Chapter 1"

    if ext == ".pdf":
        doc = pymupdf.open(str(file_path))
        try:
            if len(doc) == 0:
                raise HTTPException(status_code=422, detail="Uploaded PDF contains zero pages.")
            for idx, page in enumerate(doc, start=1):
                raw_page_text = page.get_text("text") or ""
                extracted = normalize_text(raw_page_text)
                ocr_applied = False
                conf = 0.98
                if len(extracted) < 30:
                    # Likely scanned image page -> OCR fallback
                    is_scanned = True
                    pix = page.get_pixmap(dpi=200)
                    img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
                    raw_ocr, ocr_conf, ocr_warn = _run_ocr_on_image(img, preferred_lang)
                    raw_page_text = raw_ocr
                    ocr_used = True
                    ocr_applied = True
                    conf = ocr_conf
                    if ocr_warn and ocr_warn not in warnings:
                        warnings.append(ocr_warn)
                    extracted = normalize_text(raw_ocr)
                current_chapter = _detect_chapter_heading(extracted, current_chapter)
                pages.append(
                    {
                        "page_number": idx,
                        "chapter_title": current_chapter,
                        "raw_text": raw_page_text,
                        "cleaned_text": extracted,
                        "extraction_confidence": conf,
                        "ocr_applied": ocr_applied,
                    }
                )
        finally:
            doc.close()

    elif ext in {".pptx", ".ppt"}:
        if ext == ".ppt":
            raise HTTPException(
                status_code=422,
                detail="Legacy binary .ppt is not supported without LibreOffice; please convert to .pptx or .pdf.",
            )
        prs = Presentation(str(file_path))
        for idx, slide in enumerate(prs.slides, start=1):
            parts = []
            for shape in slide.shapes:
                if shape.has_text_frame and shape.text_frame.text.strip():
                    parts.append(shape.text_frame.text.strip())
            if slide.has_notes_slide and slide.notes_slide.notes_text_frame:
                notes = slide.notes_slide.notes_text_frame.text.strip()
                if notes:
                    parts.append(f"Notes: {notes}")
            cleaned = normalize_text("\n".join(parts))
            current_chapter = _detect_chapter_heading(cleaned, f"Slide {idx}")
            pages.append(
                {
                    "page_number": idx,
                    "chapter_title": current_chapter,
                    "raw_text": cleaned,
                    "cleaned_text": cleaned,
                    "extraction_confidence": 0.96,
                    "ocr_applied": False,
                }
            )

    elif ext == ".docx":
        docx = DocxDocument(str(file_path))
        blocks = [p.text.strip() for p in docx.paragraphs if p.text and p.text.strip()]
        if not blocks:
            raise HTTPException(status_code=422, detail="Uploaded DOCX file has no readable text paragraphs.")
        # Group into ~350-word logical pages preserving heading boundaries
        buf: List[str] = []
        word_count = 0
        page_num = 1
        for blk in blocks:
            buf.append(blk)
            word_count += len(blk.split())
            if word_count >= 350:
                joined = normalize_text("\n".join(buf))
                current_chapter = _detect_chapter_heading(joined, current_chapter)
                pages.append(
                    {
                        "page_number": page_num,
                        "chapter_title": current_chapter,
                        "raw_text": joined,
                        "cleaned_text": joined,
                        "extraction_confidence": 0.97,
                        "ocr_applied": False,
                    }
                )
                buf = []
                word_count = 0
                page_num += 1
        if buf:
            joined = normalize_text("\n".join(buf))
            current_chapter = _detect_chapter_heading(joined, current_chapter)
            pages.append(
                {
                    "page_number": page_num,
                    "chapter_title": current_chapter,
                    "raw_text": joined,
                    "cleaned_text": joined,
                    "extraction_confidence": 0.97,
                    "ocr_applied": False,
                }
            )

    elif ext in {".txt", ".md"}:
        raw = file_path.read_text(encoding="utf-8", errors="replace")
        cleaned = normalize_text(raw)
        if not cleaned:
            raise HTTPException(status_code=422, detail="Uploaded text file is empty.")
        paragraphs = [p.strip() for p in cleaned.split("\n\n") if p.strip()]
        buf = []
        words = 0
        page_num = 1
        for para in paragraphs:
            buf.append(para)
            words += len(para.split())
            if words >= 350:
                joined = "\n\n".join(buf)
                current_chapter = _detect_chapter_heading(joined, current_chapter)
                pages.append(
                    {
                        "page_number": page_num,
                        "chapter_title": current_chapter,
                        "raw_text": joined,
                        "cleaned_text": joined,
                        "extraction_confidence": 1.0,
                        "ocr_applied": False,
                    }
                )
                buf = []
                words = 0
                page_num += 1
        if buf:
            joined = "\n\n".join(buf)
            current_chapter = _detect_chapter_heading(joined, current_chapter)
            pages.append(
                {
                    "page_number": page_num,
                    "chapter_title": current_chapter,
                    "raw_text": joined,
                    "cleaned_text": joined,
                    "extraction_confidence": 1.0,
                    "ocr_applied": False,
                }
            )

    elif ext in {".png", ".jpg", ".jpeg", ".webp"}:
        is_scanned = True
        ocr_used = True
        with Image.open(file_path) as img:
            raw_ocr, ocr_conf, ocr_warn = _run_ocr_on_image(img, preferred_lang)
        if ocr_warn:
            warnings.append(ocr_warn)
        pages.append(
            {
                "page_number": 1,
                "chapter_title": "Uploaded Image Page 1",
                "raw_text": raw_ocr,
                "cleaned_text": normalize_text(raw_ocr),
                "extraction_confidence": ocr_conf,
                "ocr_applied": True,
            }
        )

    if not pages:
        raise HTTPException(status_code=422, detail="Could not extract any pages from this file.")

    avg_conf = round(sum(p["extraction_confidence"] for p in pages) / len(pages), 3)
    if all(not p["cleaned_text"].strip() for p in pages):
        warnings.append(
            "No text could be extracted automatically. You can manually add or correct page text in the document preview."
        )
    return pages, is_scanned, ocr_used, (" ".join(warnings) if warnings else None), avg_conf


def chunk_pages(
    pages: List[Dict[str, Any]],
    subject: str = "General",
    max_words: int = 180,
    overlap_words: int = 35,
) -> List[Dict[str, Any]]:
    """Split pages into overlapping semantic chunks preserving page, subject, chapter, section, and confidence."""
    chunks: List[Dict[str, Any]] = []
    chunk_idx = 0

    for p in pages:
        text = (p["cleaned_text"] or "").strip()
        if not text:
            continue
        section = _detect_section(text)
        chunk_subject = p.get("subject") or subject
        chunk_topic = p.get("topic")
        sentences = re.split(r"(?<=[.!?।\n])\s+", text)
        current_words: List[str] = []

        for sent in sentences:
            s_words = sent.split()
            if not s_words:
                continue
            if len(current_words) + len(s_words) > max_words and current_words:
                chunk_text = " ".join(current_words).strip()
                chunks.append(
                    {
                        "page_number": p["page_number"],
                        "subject": chunk_subject,
                        "chapter": p["chapter_title"],
                        "section": section,
                        "topic": chunk_topic,
                        "chunk_index": chunk_idx,
                        "content": chunk_text,
                        "language": detect_script_language(chunk_text),
                        "extraction_confidence": p["extraction_confidence"],
                        "token_estimate": len(tokenize_multilingual(chunk_text)),
                    }
                )
                chunk_idx += 1
                current_words = current_words[-overlap_words:] if overlap_words > 0 else []
            current_words.extend(s_words)

        if current_words:
            chunk_text = " ".join(current_words).strip()
            chunks.append(
                {
                    "page_number": p["page_number"],
                    "subject": chunk_subject,
                    "chapter": p["chapter_title"],
                    "section": section,
                    "topic": chunk_topic,
                    "chunk_index": chunk_idx,
                    "content": chunk_text,
                    "language": detect_script_language(chunk_text),
                    "extraction_confidence": p["extraction_confidence"],
                    "token_estimate": len(tokenize_multilingual(chunk_text)),
                }
            )
            chunk_idx += 1

    return chunks


async def ingest_uploaded_document(
    db: Session,
    *,
    owner_id: int,
    file: UploadFile,
    title: Optional[str],
    subject: str,
    preferred_lang: str,
) -> Document:
    """Validate, store, parse, chunk, and persist an uploaded learning document."""
    settings = get_settings()
    safe_name = Path(file.filename or "upload.txt").name
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type '{ext}'. Supported types: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )

    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(content) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum limit of {settings.max_upload_size_mb} MB.",
        )

    # Magic byte check for PDFs
    if ext == ".pdf" and not content.lstrip().startswith(b"%PDF"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid PDF signature.")

    user_dir = settings.storage_dir / "uploads" / str(owner_id)
    user_dir.mkdir(parents=True, exist_ok=True)
    stored_path = user_dir / f"{uuid.uuid4().hex}{ext}"
    stored_path.write_bytes(content)

    try:
        pages, is_scanned, ocr_used, warning, avg_conf = _extract_pages_from_file(
            stored_path, ext, preferred_lang
        )
    except HTTPException:
        stored_path.unlink(missing_ok=True)
        raise
    except Exception as exc:  # noqa: BLE001
        stored_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Could not parse uploaded document safely: {type(exc).__name__}",
        ) from exc

    full_sample = " ".join(p["cleaned_text"] for p in pages[:3])
    detected_lang = detect_script_language(full_sample)
    trust_status = "awaiting_review" if (ocr_used and avg_conf < 0.75) else "source_verified"
    if all(not p["cleaned_text"].strip() for p in pages):
        proc_status = "requires_correction"
    elif ocr_used and avg_conf < 0.65:
        proc_status = "requires_correction"
    elif warning:
        proc_status = "partially_processed"
    else:
        proc_status = "indexed"

    clean_subj = subject.strip()[:120] or "General"
    doc = Document(
        owner_id=owner_id,
        title=(title or Path(safe_name).stem).strip()[:250],
        subject=clean_subj,
        source_type="uploaded_student",
        processing_status=proc_status,
        filename=safe_name,
        file_type=ext.lstrip("."),
        file_size_bytes=len(content),
        storage_path=str(stored_path),
        language_detected=detected_lang,
        page_count=len(pages),
        is_scanned=is_scanned,
        ocr_used=ocr_used,
        ocr_quality_warning=warning,
        extraction_confidence=avg_conf,
        trust_status=trust_status,
        is_sample_demo=False,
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
                extraction_confidence=p["extraction_confidence"],
                ocr_applied=p["ocr_applied"],
            )
        )

    for ch in chunk_pages(pages, subject=clean_subj):
        db.add(DocumentChunk(document_id=doc.id, **ch))

    db.commit()
    db.refresh(doc)
    return doc


def create_sample_demo_document(
    db: Session,
    owner_id: int,
    stage_id: Optional[str] = None,
    subject_filter: Optional[str] = None,
) -> Document:
    """Create a clearly labeled sample textbook matched strictly to the learner's selected stream/subject."""
    import json
    from app.models.models import LearnerProfile
    from app.services.curriculum_catalog import (
        DISCIPLINE_SAMPLE_LESSONS,
        get_lessons_for_selection,
        get_stage_for_education_level,
    )
    from app.services.sample_content import SAMPLE_DEMO_CHAPTERS

    prof = db.scalar(select(LearnerProfile).where(LearnerProfile.user_id == owner_id))
    selected_subjects: List[str] = []
    if prof is not None:
        try:
            selected_subjects = json.loads(prof.selected_subjects_json or "[]")
        except ValueError:
            selected_subjects = []
        if not selected_subjects and prof.onboarding_completed:
            try:
                topics_interest = json.loads(prof.topics_of_interest_json or "[]")
            except ValueError:
                topics_interest = []
            if topics_interest:
                selected_subjects = topics_interest
            elif prof.subject_goal and prof.subject_goal not in ("Core Learning", "General Learning", "Open Learning"):
                selected_subjects = [prof.subject_goal]
        if not stage_id and prof.onboarding_completed:
            stage_id = prof.education_level_id or get_stage_for_education_level(prof.education_level)

    if subject_filter:
        selected_subjects = [subject_filter]

    if subject_filter and subject_filter in DISCIPLINE_SAMPLE_LESSONS:
        lesson = DISCIPLINE_SAMPLE_LESSONS[subject_filter]
        doc_title = f"{lesson['subject']} — Curated Sample Lesson"
        doc_subject = lesson["subject"]
        chapters = [
            {
                "page_number": 1,
                "chapter_title": lesson["chapter_title"],
                "text": lesson["text"],
                "subject": lesson["subject"],
                "topic": lesson["topic"],
            }
        ]
        filename = f"learnease_sample_{lesson['subject_id']}.txt"
    elif stage_id or (prof is not None and prof.onboarding_completed):
        lessons = get_lessons_for_selection(education_level_id=stage_id, subjects=selected_subjects)
        stage_names = {
            "nursery_primary": "Nursery–Class 5 Foundations (Curated Sample)",
            "school_6_10": "Class 6–10 SSC & CBSE Core (Curated Sample)",
            "intermediate": "Intermediate Stream Guide (Curated Sample)",
            "diploma": "Diploma Polytechnic Engineering (Curated Sample)",
            "btech": "B.Tech Engineering Modules (Curated Sample)",
        }
        doc_title = stage_names.get(stage_id or "", "Open Learning Foundations (Curated Sample)")
        doc_subject = lessons[0]["subject"] if len(lessons) == 1 else (selected_subjects[0] if selected_subjects else lessons[0]["subject"])
        chapters = [
            {
                "page_number": idx,
                "chapter_title": l["chapter_title"],
                "text": l["text"],
                "subject": l["subject"],
                "topic": l["topic"],
            }
            for idx, l in enumerate(lessons, start=1)
        ]
        slug_stage = stage_id or "open"
        slug = f"{slug_stage}_{doc_subject.lower().replace(' ', '_')[:20]}"
        filename = f"learnease_sample_{slug}.txt"
    else:
        doc_title = "Sample Foundation Textbook (Demo Mode)"
        doc_subject = "Core STEM Foundations"
        chapters = SAMPLE_DEMO_CHAPTERS
        filename = "learnease_sample_foundations.txt"

    existing = db.scalar(
        select(Document).where(
            Document.owner_id == owner_id,
            Document.filename == filename,
            Document.is_sample_demo.is_(True),
            Document.is_deleted.is_(False),
        )
    )
    if existing is not None:
        return existing

    doc = Document(
        owner_id=owner_id,
        title=doc_title,
        education_level_id=stage_id or (prof.education_level_id if prof else None),
        board_id=prof.board_id if prof else None,
        stream_id=prof.stream_id if prof else None,
        subject=doc_subject,
        source_type="curated_sample",
        processing_status="indexed",
        filename=filename,
        file_type="txt",
        file_size_bytes=sum(len(c["text"].encode("utf-8")) for c in chapters),
        storage_path=f"builtin://{filename}",
        language_detected="en",
        page_count=len(chapters),
        is_scanned=False,
        ocr_used=False,
        ocr_quality_warning=None,
        extraction_confidence=1.0,
        trust_status="source_verified",
        is_sample_demo=True,
        is_approved_library=True,
    )
    db.add(doc)
    db.flush()

    pages = []
    for ch in chapters:
        p = {
            "page_number": ch["page_number"],
            "chapter_title": ch["chapter_title"],
            "raw_text": ch["text"],
            "cleaned_text": ch["text"],
            "extraction_confidence": 1.0,
            "ocr_applied": False,
            "subject": ch.get("subject", doc_subject),
            "topic": ch.get("topic"),
        }
        pages.append(p)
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

    for ch_chunk in chunk_pages(pages, subject=doc_subject):
        db.add(DocumentChunk(document_id=doc.id, **ch_chunk))

    db.commit()
    db.refresh(doc)
    return doc


def update_page_text_and_rechunk(
    db: Session, doc: Document, page_number: int, corrected_text: str
) -> DocumentPage:
    """Allow a learner to correct poor OCR text on a page and rebuild document chunks."""
    page = db.scalar(
        select(DocumentPage).where(DocumentPage.document_id == doc.id, DocumentPage.page_number == page_number)
    )
    if page is None:
        raise HTTPException(status_code=404, detail="Page not found.")

    cleaned = normalize_text(corrected_text)
    page.cleaned_text = cleaned
    page.extraction_confidence = 1.0
    page.user_corrected = True

    all_pages = db.scalars(
        select(DocumentPage).where(DocumentPage.document_id == doc.id).order_by(DocumentPage.page_number)
    ).all()
    page_dicts = [
        {
            "page_number": p.page_number,
            "chapter_title": p.chapter_title,
            "cleaned_text": p.cleaned_text,
            "extraction_confidence": p.extraction_confidence,
        }
        for p in all_pages
    ]

    db.execute(delete(DocumentChunk).where(DocumentChunk.document_id == doc.id))
    for ch in chunk_pages(page_dicts, subject=doc.subject):
        db.add(DocumentChunk(document_id=doc.id, **ch))

    doc.extraction_confidence = round(sum(p["extraction_confidence"] for p in page_dicts) / len(page_dicts), 3)
    doc.trust_status = "human_reviewed"
    doc.processing_status = "indexed"
    db.commit()
    db.refresh(page)
    return page


def reindex_document(db: Session, doc: Document) -> Document:
    """Re-run text extraction / chunking for an existing uploaded document."""
    all_pages = db.scalars(
        select(DocumentPage).where(DocumentPage.document_id == doc.id).order_by(DocumentPage.page_number)
    ).all()
    if doc.storage_path and not doc.storage_path.startswith("builtin://") and Path(doc.storage_path).exists():
        ext = f".{doc.file_type.lower()}"
        pages, is_scanned, ocr_used, warning, avg_conf = _extract_pages_from_file(
            Path(doc.storage_path), ext, "en"
        )
        db.execute(delete(DocumentPage).where(DocumentPage.document_id == doc.id))
        for p in pages:
            db.add(DocumentPage(document_id=doc.id, **p))
        page_dicts = pages
        doc.is_scanned = is_scanned
        doc.ocr_used = ocr_used
        doc.ocr_quality_warning = warning
        doc.extraction_confidence = avg_conf
    else:
        page_dicts = [
            {
                "page_number": p.page_number,
                "chapter_title": p.chapter_title,
                "cleaned_text": p.cleaned_text,
                "extraction_confidence": p.extraction_confidence,
            }
            for p in all_pages
        ]

    db.execute(delete(DocumentChunk).where(DocumentChunk.document_id == doc.id))
    for ch in chunk_pages(page_dicts, subject=doc.subject):
        db.add(DocumentChunk(document_id=doc.id, **ch))
    doc.processing_status = "indexed"
    db.commit()
    db.refresh(doc)
    return doc
