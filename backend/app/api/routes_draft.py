"""
POST /api/draft — guided-interview answers in, assembled draft + risk
report out. The report shape matches /api/check exactly, since it runs
through the identical pipeline (Section 3).
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.api.report_serializer import serialize_report
from app.config import canonical_domain, canonical_jurisdiction, is_supported
from app.drafting.clause_bank import assemble_draft, get_interview_schema
from app.pipeline import run_pipeline
from app.report_store import save_report

router = APIRouter()


class DraftRequest(BaseModel):
    jurisdiction: str
    domain: str
    answers: dict


def _to_report_json(result, jurisdiction: str, domain: str) -> dict:
    return serialize_report(result, jurisdiction, domain)


@router.get("/api/interview-schema/{jurisdiction}/{domain}")
def interview_schema(jurisdiction: str, domain: str):
    norm_j = canonical_jurisdiction(jurisdiction)
    norm_d = canonical_domain(domain)
    if not is_supported(norm_j, norm_d):
        raise HTTPException(status_code=400, detail="UNSUPPORTED_COMBINATION")
    return get_interview_schema(norm_j, norm_d)


@router.post("/api/draft")
def draft_contract(req: DraftRequest):
    jurisdiction = canonical_jurisdiction(req.jurisdiction)
    domain = canonical_domain(req.domain)

    if not is_supported(jurisdiction, domain):
        raise HTTPException(status_code=400, detail="UNSUPPORTED_COMBINATION")

    draft_text = assemble_draft(jurisdiction, domain, req.answers)
    result = run_pipeline(draft_text, jurisdiction, domain)
    report = _to_report_json(result, jurisdiction, domain)
    report["reportId"] = save_report(report)
    report["statutesAsOf"] = "2026-12-09"
    report["documentName"] = "Generated Docket draft"
    return {"draftText": draft_text, "report": report}
