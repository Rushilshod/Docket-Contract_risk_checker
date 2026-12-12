import io

from fastapi import UploadFile

from app.api.routes_check import check_contract
from app.api.routes_draft import DraftRequest, draft_contract, interview_schema


def test_check_route_returns_frontend_compatible_report(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "REPLACE_ME")
    monkeypatch.setenv("GOOGLE_API_KEY", "REPLACE_ME")
    upload = UploadFile(filename="sample.txt", file=io.BytesIO(b"Confidential information must be kept secret. The governing law is India."))

    body = check_contract("india", "nda_service", upload)

    assert body["jurisdiction"] == "india"
    assert body["domain"] == "nda_service"
    assert set(body.keys()) >= {"jurisdiction", "domain", "generatedAt", "summary", "stages", "findings", "missingClauses"}
    assert set(body["stages"].keys()) >= {"Signing", "Performance", "Termination"}


def test_draft_route_returns_draft_text_and_report(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "REPLACE_ME")
    monkeypatch.setenv("GOOGLE_API_KEY", "REPLACE_ME")
    req = DraftRequest(
        jurisdiction="india",
        domain="nda_service",
        answers={
            "party_a": "Acme",
            "party_b": "Beta",
            "term_months": "12",
            "auto_renew": "No",
            "scope": "Software development services",
        },
    )

    body = draft_contract(req)

    assert "draftText" in body
    assert body["report"]["jurisdiction"] == "india"
    assert body["report"]["domain"] == "nda_service"


def test_interview_schema_route_returns_canonical_fields():
    schema = interview_schema("india", "nda_service")
    field_ids = [f["id"] for f in schema["fields"]]
    assert field_ids == ["party_a", "party_b", "term_months", "auto_renew", "scope"]


def test_check_route_exposes_explanation_in_each_flag(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "REPLACE_ME")
    monkeypatch.setenv("GOOGLE_API_KEY", "REPLACE_ME")
    upload = UploadFile(filename="sample.txt", file=io.BytesIO(b"Confidential information must be kept secret. The governing law is India."))

    body = check_contract("india", "nda_service", upload)

    flags = [flag for stage in body["stages"].values() for flag in stage]
    assert flags
    assert all("explanation" in flag for flag in flags)
    assert any(flag["explanation"] for flag in flags)
