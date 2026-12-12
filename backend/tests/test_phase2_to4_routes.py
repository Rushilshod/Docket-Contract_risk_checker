from fastapi.testclient import TestClient

from app.main import app
from app.report_store import save_report

client = TestClient(app)


def test_check_persists_report_id():
    response = client.post(
        "/api/check",
        data={"jurisdiction": "india", "domain": "nda_service"},
        files={"file": ("contract.txt", b"CONFIDENTIALITY. Keep information confidential for 2 years.", "text/plain")},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["reportId"].startswith("RPT-")
    assert body["jurisdiction"] == "india"


def test_chat_missing_report_is_404():
    response = client.post("/api/chat", json={"report_id": "RPT-NOTFOUND", "messages": [{"role": "user", "content": "What is risky?"}]})
    assert response.status_code == 404


def test_chat_uses_persisted_report():
    report_id = save_report({
        "jurisdiction": "india",
        "domain": "nda_service",
        "findings": [{"findingId": "F-01", "title": "Test", "evidence": [{"node_id": "india:ICA:27", "text": "Restraint text"}]}],
        "missingClauses": [],
        "summary": {"high": 1, "medium": 0, "missing": 0, "ok": 1},
    })
    response = client.post("/api/chat", json={"report_id": report_id, "messages": [{"role": "user", "content": "What is risky?"}]})
    assert response.status_code == 200
    assert "answer" in response.json()


def test_docx_export_requires_acknowledgement():
    response = client.post("/api/draft/export", json={"draft_id": "DRAFT-TEST", "format": "docx", "draft_text": "PARTIES. Test draft.", "acknowledged": False})
    assert response.status_code == 400


def test_docx_export_returns_document():
    response = client.post("/api/draft/export", json={"draft_id": "DRAFT-TEST", "format": "docx", "draft_text": "PARTIES. Test draft.", "acknowledged": True})
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/vnd.openxmlformats")


def test_lawyer_list_returns_list():
    response = client.get("/api/lawyers")
    assert response.status_code == 200
    assert isinstance(response.json().get("lawyers"), list)


def test_admin_lawyer_requires_token():
    response = client.post("/api/admin/lawyers", json={"name": "Test Lawyer"})
    assert response.status_code == 401
