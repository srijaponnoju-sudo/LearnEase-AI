"""Document upload, OCR status, page inspection/correction, and personal library routes."""

import json
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.models import Document, DocumentPage, Flashcard, GeneratedResource, User
from app.schemas.learning import (
    DocumentOut,
    DocumentPageOut,
    GeneratedResourceOut,
    PageCorrectionRequest,
    TransformRequest,
)
from app.services.document_service import (
    create_sample_demo_document,
    get_ocr_capabilities,
    ingest_uploaded_document,
    reindex_document,
    update_page_text_and_rechunk,
)
from app.services.cross_lingual import detect_script_language
from app.services.tutor_service import transform_document_content


router = APIRouter(tags=["documents-library"])


def _doc_to_out(doc: Document) -> DocumentOut:
    return DocumentOut(
        id=doc.id,
        title=doc.title,
        subject=doc.subject,
        education_level_id=doc.education_level_id,
        board_id=doc.board_id,
        stream_id=doc.stream_id,
        source_type=doc.source_type,
        processing_status=doc.processing_status,
        filename=doc.filename,
        file_type=doc.file_type,
        file_size_bytes=doc.file_size_bytes,
        language_detected=doc.language_detected,
        page_count=doc.page_count,
        is_scanned=doc.is_scanned,
        ocr_used=doc.ocr_used,
        ocr_quality_warning=doc.ocr_quality_warning,
        extraction_confidence=doc.extraction_confidence,
        trust_status=doc.trust_status,
        is_sample_demo=doc.is_sample_demo,
        created_at=doc.created_at,
    )


@router.get("/documents/ocr-capabilities")
def ocr_capabilities(current_user: User = Depends(get_current_user)) -> dict:
    return get_ocr_capabilities()


@router.post("/documents/demo-seed", response_model=DocumentOut)
def seed_demo_document(
    stage_id: Optional[str] = None,
    subject: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentOut:
    doc = create_sample_demo_document(db, current_user.id, stage_id=stage_id, subject_filter=subject)
    return _doc_to_out(doc)


@router.post("/documents/upload", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    title: Optional[str] = Form(default=None),
    subject: str = Form(default="General"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentOut:
    pref_lang = current_user.learner_profile.preferred_language if current_user.learner_profile else "te"
    doc = await ingest_uploaded_document(
        db,
        owner_id=current_user.id,
        file=file,
        title=title,
        subject=subject,
        preferred_lang=pref_lang,
    )
    return _doc_to_out(doc)


@router.get("/documents", response_model=List[DocumentOut])
def list_documents(
    search: str = "",
    subject: str = "",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[DocumentOut]:
    stmt = select(Document).where(Document.owner_id == current_user.id, Document.is_deleted.is_(False))
    if search.strip():
        stmt = stmt.where(Document.title.ilike(f"%{search.strip()}%"))
    if subject.strip():
        stmt = stmt.where(Document.subject.ilike(f"%{subject.strip()}%"))
    docs = db.scalars(stmt.order_by(Document.created_at.desc())).all()
    return [_doc_to_out(d) for d in docs]


@router.post("/documents/{doc_id}/retry", response_model=DocumentOut)
def retry_document_processing(
    doc_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> DocumentOut:
    doc = db.scalar(
        select(Document).where(
            Document.id == doc_id, Document.owner_id == current_user.id, Document.is_deleted.is_(False)
        )
    )
    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    updated = reindex_document(db, doc)
    return _doc_to_out(updated)


@router.get("/documents/{doc_id}/pages", response_model=List[DocumentPageOut])
def get_document_pages(
    doc_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> List[DocumentPageOut]:
    doc = db.scalar(
        select(Document).where(
            Document.id == doc_id, Document.owner_id == current_user.id, Document.is_deleted.is_(False)
        )
    )
    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    pages = db.scalars(
        select(DocumentPage).where(DocumentPage.document_id == doc.id).order_by(DocumentPage.page_number)
    ).all()
    return [
        DocumentPageOut(
            page_number=p.page_number,
            chapter_title=p.chapter_title,
            raw_text=p.raw_text,
            cleaned_text=p.cleaned_text,
            language_detected=detect_script_language(p.cleaned_text),
            extraction_confidence=p.extraction_confidence,
            ocr_applied=p.ocr_applied,
            user_corrected=p.user_corrected,
        )
        for p in pages
    ]


@router.patch("/documents/{doc_id}/pages/{page_number}", response_model=DocumentPageOut)
def correct_document_page(
    doc_id: int,
    page_number: int,
    payload: PageCorrectionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentPageOut:
    doc = db.scalar(
        select(Document).where(
            Document.id == doc_id, Document.owner_id == current_user.id, Document.is_deleted.is_(False)
        )
    )
    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    page = update_page_text_and_rechunk(db, doc, page_number, payload.corrected_text)
    return DocumentPageOut(
        page_number=page.page_number,
        chapter_title=page.chapter_title,
        raw_text=page.raw_text,
        cleaned_text=page.cleaned_text,
        language_detected=detect_script_language(page.cleaned_text),
        extraction_confidence=page.extraction_confidence,
        ocr_applied=page.ocr_applied,
        user_corrected=page.user_corrected,
    )


@router.delete("/documents/{doc_id}")
def delete_document(
    doc_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    doc = db.scalar(
        select(Document).where(
            Document.id == doc_id, Document.owner_id == current_user.id, Document.is_deleted.is_(False)
        )
    )
    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    doc.is_deleted = True
    db.commit()
    return {"status": "deleted", "document_id": doc_id}


@router.post("/library/transform", response_model=GeneratedResourceOut)
async def transform_content(
    payload: TransformRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GeneratedResourceOut:
    res = await transform_document_content(db, user_id=current_user.id, payload=payload)
    return GeneratedResourceOut(
        id=res.id,
        document_id=res.document_id,
        chapter=res.chapter,
        resource_type=res.resource_type,
        language=res.language,
        title=res.title,
        content=json.loads(res.content_json),
        evidence_status=res.evidence_status,
        ai_mode=res.ai_mode,
        source_refs=json.loads(res.source_ref_json or "[]"),
        saved_to_library=res.saved_to_library,
        created_at=res.created_at,
    )


@router.get("/library/resources", response_model=List[GeneratedResourceOut])
def list_library_resources(
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> List[GeneratedResourceOut]:
    rows = db.scalars(
        select(GeneratedResource)
        .where(GeneratedResource.user_id == current_user.id)
        .order_by(GeneratedResource.created_at.desc())
    ).all()
    return [
        GeneratedResourceOut(
            id=r.id,
            document_id=r.document_id,
            chapter=r.chapter,
            resource_type=r.resource_type,
            language=r.language,
            title=r.title,
            content=json.loads(r.content_json),
            evidence_status=r.evidence_status,
            ai_mode=r.ai_mode,
            source_refs=json.loads(r.source_ref_json or "[]"),
            saved_to_library=r.saved_to_library,
            created_at=r.created_at,
        )
        for r in rows
    ]


@router.get("/library/flashcards")
def list_flashcards(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list:
    cards = db.scalars(
        select(Flashcard).where(Flashcard.user_id == current_user.id).order_by(Flashcard.next_review_at)
    ).all()
    return [
        {
            "id": c.id,
            "topic": c.topic,
            "language": c.language,
            "front": c.front,
            "back": c.back,
            "source_page": c.source_page,
            "interval_days": c.interval_days,
            "repetitions": c.repetitions,
            "next_review_at": c.next_review_at.isoformat(),
        }
        for c in cards
    ]
