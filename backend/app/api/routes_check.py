"""
POST /api/check — upload a contract, run the pipeline, return a risk report.
Response shape must match what frontend/src/api/client.js expects, so the
mock and the real backend are interchangeable from the UI's point of view.
"""
from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.api.report_serializer import serialize_report
from app.config import canonical_domain, canonical_jurisdiction, is_supported
from app.ingestion.parser import parse_document
from app.pipeline import run_pipeline
from app.report_store import save_report

router = APIRouter()


def _to_report_json(result, jurisdiction: str, domain: str) -> dict:
    return serialize_report(result, jurisdiction, domain)


@router.post("/api/check")
def check_contract(
    jurisdiction: str = Form(...),
    domain: str = Form(...),
    file: UploadFile = File(...),
):
    jurisdiction = canonical_jurisdiction(jurisdiction)
    domain = canonical_domain(domain)

    if not is_supported(jurisdiction, domain):
        raise HTTPException(status_code=400, detail="UNSUPPORTED_COMBINATION")

    file.file.seek(0)
    file_bytes = file.file.read()
    parsed = parse_document(file.filename or "document.txt", file_bytes)
    if not parsed.raw_text.strip():
        raise HTTPException(status_code=400, detail="EMPTY_DOCUMENT")

    result = run_pipeline(parsed.raw_text, jurisdiction, domain)
    report = _to_report_json(result, jurisdiction, domain)
    report["reportId"] = save_report(report)
    report["statutesAsOf"] = "2026-12-09"
    report["documentName"] = file.filename or "uploaded-contract"
    return report
