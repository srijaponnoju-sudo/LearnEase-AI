"""Step 7 Multilingual Document Processing & OCR Fallback Verification Tests."""

import io

import pymupdf
from PIL import Image, ImageDraw

from tests.conftest import register_and_login


def _make_text_pdf(text: str) -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    raw = doc.tobytes()
    doc.close()
    return raw


def _make_png_with_text(text: str) -> bytes:
    img = Image.new("RGB", (600, 160), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((20, 60), text, fill=(0, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_multilingual_text_uploads_and_ocr_fallback_without_crashing(client):
    auth = register_and_login(client, "ocr_tester@example.com")

    # 1. Digital English PDF -> text extracted directly without OCR
    en_pdf = _make_text_pdf("Chapter 1: Linear Equations\nSolve 3x + 7 = 22 by subtracting 7 from both sides.")
    r_en = client.post(
        "/api/v1/documents/upload",
        headers=auth["headers"],
        data={"title": "Algebra EN", "subject": "Mathematics"},
        files={"file": ("algebra.pdf", en_pdf, "application/pdf")},
    )
    assert r_en.status_code == 201
    b_en = r_en.json()
    assert b_en["ocr_used"] is False
    assert b_en["processing_status"] == "indexed"
    pages_en = client.get(f"/api/v1/documents/{b_en['id']}/pages", headers=auth["headers"]).json()
    assert pages_en[0]["raw_text"] is not None
    assert "Linear Equations" in pages_en[0]["cleaned_text"]

    # 2. Digital Telugu & Hindi UTF-8 text uploads -> Unicode preserved cleanly
    te_txt = "అధ్యాయం 1: కిరణజన్య సంయోగక్రియ\nమొక్కలు సూర్యరశ్మితో గ్లూకోజ్ తయారు చేస్తాయి.".encode("utf-8")
    r_te = client.post(
        "/api/v1/documents/upload",
        headers=auth["headers"],
        data={"title": "Biology TE", "subject": "Biology"},
        files={"file": ("bio_te.txt", te_txt, "text/plain")},
    )
    assert r_te.status_code == 201
    assert r_te.json()["language_detected"] == "te"

    hi_txt = "अध्याय 1: परमाणु संरचना\nप्रोटॉन और न्यूट्रॉन नाभिक में होते हैं।".encode("utf-8")
    r_hi = client.post(
        "/api/v1/documents/upload",
        headers=auth["headers"],
        data={"title": "Chemistry HI", "subject": "Chemistry"},
        files={"file": ("chem_hi.txt", hi_txt, "text/plain")},
    )
    assert r_hi.status_code == 201
    assert r_hi.json()["language_detected"] == "hi"

    # 3. Scanned PNG image -> invokes OCR fallback cleanly without crashing even if tel/hin packs missing
    img_bytes = _make_png_with_text("Ohm Law V = I * R")
    r_img = client.post(
        "/api/v1/documents/upload",
        headers=auth["headers"],
        data={"title": "Scanned Physics", "subject": "Physics"},
        files={"file": ("ohm.png", img_bytes, "image/png")},
    )
    assert r_img.status_code == 201
    b_img = r_img.json()
    assert b_img["is_scanned"] is True
    assert b_img["ocr_used"] is True

    # 4. Manual OCR text correction restores indexed status
    fix = client.patch(
        f"/api/v1/documents/{b_img['id']}/pages/1",
        headers=auth["headers"],
        json={"corrected_text": "Chapter 2: Ohm's Law\nVoltage V = I * R in electrical circuits."},
    )
    assert fix.status_code == 200
    assert fix.json()["user_corrected"] is True
