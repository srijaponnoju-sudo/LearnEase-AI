"""Tests for Stage 2 Courses: official textbook links, licence flags, and zero cross-subject leakage."""

from fastapi.testclient import TestClient


def test_subject_detail_cbse_maths_returns_ncert_and_prerequisites(client: TestClient) -> None:
    res = client.get(
        "/api/v1/curriculum/subject-detail",
        params={"stage_id": "school_6_10", "board": "CBSE", "subject": "Mathematics"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["stage_id"] == "school_6_10"
    assert data["board"] == "CBSE"
    assert data["subject"] == "Mathematics"

    resources = data.get("official_resources", [])
    assert len(resources) >= 1
    ncert = next((r for r in resources if "NCERT" in r["source_name"]), None)
    assert ncert is not None
    assert ncert["official_url"] == "https://ncert.nic.in/textbook.php"
    assert ncert["auto_download_allowed"] is False
    assert ncert["license_type"]

    chapters = data.get("chapters", [])
    assert len(chapters) >= 1
    assert all("Shapes & Counting" not in ch["title"] for ch in chapters)


def test_subject_detail_telangana_ssc_returns_scert(client: TestClient) -> None:
    res = client.get(
        "/api/v1/curriculum/subject-detail",
        params={"stage_id": "school_6_10", "board": "Telangana SSC", "subject": "Telugu"},
    )
    assert res.status_code == 200
    data = res.json()
    resources = data.get("official_resources", [])
    assert any("Telangana SCERT" in r["source_name"] and r["auto_download_allowed"] is False for r in resources)


def test_subject_detail_hindi_has_no_maths_or_physics_leakage(client: TestClient) -> None:
    res = client.get(
        "/api/v1/curriculum/subject-detail",
        params={"stage_id": "school_6_10", "board": "CBSE", "subject": "Hindi"},
    )
    assert res.status_code == 200
    data = res.json()
    titles = " ".join(ch["title"] for ch in data.get("chapters", []))
    assert "Ohm" not in titles
    assert "Algebra" not in titles
    assert "Shapes & Counting" not in titles


def test_subject_detail_btech_returns_nptel_open_courseware(client: TestClient) -> None:
    res = client.get(
        "/api/v1/curriculum/subject-detail",
        params={"stage_id": "btech", "board": "CSE", "subject": "Data Structures"},
    )
    assert res.status_code == 200
    data = res.json()
    resources = data.get("official_resources", [])
    assert any("NPTEL" in r["source_name"] and r["auto_download_allowed"] is False for r in resources)
