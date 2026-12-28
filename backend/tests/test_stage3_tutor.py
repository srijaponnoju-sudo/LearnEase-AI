"""Tests for Stage 3 AI Tutor: grounded page citations, honest abstention, and safe math/code verification."""

from fastapi.testclient import TestClient


def _auth_header(client: TestClient, email: str) -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "full_name": "Stage3 Learner",
            "password": "Str0ng!1",
            "role": "student",
            "preferred_language": "en",
        },
    )
    assert res.status_code == 201
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_tutor_document_citations_and_honest_abstention(client: TestClient) -> None:
    headers = _auth_header(client, "st3_doc@example.com")

    # Seed sample Biology textbook
    seed = client.post("/api/v1/documents/demo-seed?stage_id=school_6_10&subject=Biology", headers=headers)
    assert seed.status_code == 200
    doc_id = seed.json()["id"]

    # Grounded question -> must cite page_number
    res_ok = client.post(
        "/api/v1/agent/chat",
        headers=headers,
        json={
            "document_id": doc_id,
            "question": "According to my uploaded textbook, how does the human digestive system work?",
        },
    )
    assert res_ok.status_code == 200
    data_ok = res_ok.json()
    assert data_ok["abstained"] is False
    assert len(data_ok["citations"]) >= 1
    assert data_ok["citations"][0]["page_number"] >= 1

    # Uncovered question -> must abstain honestly with zero fabricated citations
    res_abs = client.post(
        "/api/v1/agent/chat",
        headers=headers,
        json={
            "document_id": doc_id,
            "question": "From my uploaded textbook, what does it say about quantum chromodynamics quarks?",
        },
    )
    assert res_abs.status_code == 200
    data_abs = res_abs.json()
    assert data_abs["abstained"] is True
    assert data_abs["citations"] == []
    assert "could not find" in data_abs["answer"].lower()


def test_tutor_safe_math_verification(client: TestClient) -> None:
    headers = _auth_header(client, "st3_math@example.com")

    r1 = client.post(
        "/api/v1/agent/chat",
        headers=headers,
        json={"question": "calculate (15 * 4) + 12 / 3"},
    )
    assert r1.status_code == 200
    v1 = r1.json().get("verification", {}).get("math", {})
    assert v1.get("verified") is True
    assert v1.get("computed_result") == "64"

    r2 = client.post(
        "/api/v1/agent/chat",
        headers=headers,
        json={"question": "solve 2x + 6 = 14"},
    )
    assert r2.status_code == 200
    v2 = r2.json().get("verification", {}).get("math", {})
    assert v2.get("verified") is True
    assert v2.get("computed_result") == "x = 4"

    r3 = client.post(
        "/api/v1/agent/chat",
        headers=headers,
        json={"question": "check 2 + 2 = 5"},
    )
    assert r3.status_code == 200
    v3 = r3.json().get("verification", {}).get("math", {})
    assert v3.get("verified") is False
    assert v3.get("computed_result") == "4 != 5"


def test_tutor_safe_python_sandbox_allows_safe_and_blocks_unsafe(client: TestClient) -> None:
    headers = _auth_header(client, "st3_code@example.com")

    safe_q = "Check this python code:\n```python\nnums = [1, 2, 3, 4]\nprint(sum(nums))\n```"
    r_ok = client.post("/api/v1/agent/chat", headers=headers, json={"question": safe_q})
    assert r_ok.status_code == 200
    c_ok = r_ok.json().get("verification", {}).get("code", {})
    assert c_ok.get("executed") is True
    assert c_ok.get("ok") is True
    assert c_ok.get("stdout") == "10"

    unsafe_q = "Check this python code:\n```python\nimport os\nprint(os.getcwd())\n```"
    r_blk = client.post("/api/v1/agent/chat", headers=headers, json={"question": unsafe_q})
    assert r_blk.status_code == 200
    c_blk = r_blk.json().get("verification", {}).get("code", {})
    assert c_blk.get("executed") is False
    assert c_blk.get("blocked_reason")
