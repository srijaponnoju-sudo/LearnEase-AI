"""Tests for document upload validation, PDF parsing, cross-lingual Telugu->English RAG, citations, and abstention."""

import pymupdf

from tests.conftest import register_and_login


def _make_sample_pdf_bytes(text: str) -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def test_upload_validation_and_ownership(client):
    s1 = register_and_login(client, "doc_owner1@example.com")
    s2 = register_and_login(client, "doc_owner2@example.com")

    # Reject unsupported extension
    bad_ext = client.post(
        "/api/v1/documents/upload",
        headers=s1["headers"],
        files={"file": ("malware.exe", b"MZ1234", "application/octet-stream")},
    )
    assert bad_ext.status_code == 400

    # Reject spoofed PDF signature
    bad_pdf = client.post(
        "/api/v1/documents/upload",
        headers=s1["headers"],
        files={"file": ("fake.pdf", b"not-a-pdf", "application/pdf")},
    )
    assert bad_pdf.status_code == 400

    # Valid generated PDF upload
    pdf_bytes = _make_sample_pdf_bytes(
        "Chapter 1: Photosynthesis\nChlorophyll absorbs sunlight to turn CO2 and water into glucose and oxygen."
    )
    ok_res = client.post(
        "/api/v1/documents/upload",
        headers=s1["headers"],
        data={"title": "Biology Unit 1", "subject": "Biology"},
        files={"file": ("bio_unit1.pdf", pdf_bytes, "application/pdf")},
    )
    assert ok_res.status_code == 201, ok_res.text
    doc_id = ok_res.json()["id"]

    # Another student cannot view s1's private document
    forbidden = client.get(f"/api/v1/documents/{doc_id}/pages", headers=s2["headers"])
    assert forbidden.status_code == 404


def test_cross_lingual_telugu_rag_and_abstention(client):
    auth = register_and_login(client, "rag_telugu@example.com")
    seed = client.post("/api/v1/documents/demo-seed", headers=auth["headers"])
    assert seed.status_code == 200
    doc_id = seed.json()["id"]

    # Ask a Telugu question about an English chapter (Workflow A & G)
    ask_te = client.post(
        "/api/v1/tutor/ask",
        headers=auth["headers"],
        json={
            "document_id": doc_id,
            "question": "కిరణజన్య సంయోగక్రియ మరియు హరితరేణువు గురించి వివరించండి?",
            "language": "te",
            "teaching_mode": "patient",
        },
    )
    assert ask_te.status_code == 200, ask_te.text
    body = ask_te.json()
    assert body["abstained"] is False
    assert len(body["citations"]) >= 1
    assert body["citations"][0]["page_number"] == 1
    assert "Photosynthesis" in body["citations"][0]["chapter"] or "chlorophyll" in body["citations"][0]["excerpt"].lower()

    # Ask an unrelated question not covered in the document (Workflow J)
    abstain_res = client.post(
        "/api/v1/tutor/ask",
        headers=auth["headers"],
        json={
            "document_id": doc_id,
            "question": "What was the winning cricket score in Antarctica in 2045?",
            "language": "en",
            "teaching_mode": "patient",
        },
    )
    assert abstain_res.status_code == 200
    ab_body = abstain_res.json()
    assert ab_body["abstained"] is True
    assert ab_body["citations"] == []


def test_content_transformation_saves_to_library(client):
    auth = register_and_login(client, "transform_user@example.com")
    doc_id = client.post("/api/v1/documents/demo-seed", headers=auth["headers"]).json()["id"]

    for rtype in ("concept_bridge", "flashcards", "local_context", "mind_map"):
        res = client.post(
            "/api/v1/library/transform",
            headers=auth["headers"],
            json={"document_id": doc_id, "resource_type": rtype, "language": "te", "local_context": "markets"},
        )
        assert res.status_code == 200, res.text

    lib = client.get("/api/v1/library/resources", headers=auth["headers"]).json()
    assert len(lib) >= 4
    cards = client.get("/api/v1/library/flashcards", headers=auth["headers"]).json()
    assert len(cards) >= 1
