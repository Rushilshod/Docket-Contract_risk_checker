"""Report-grounded chat endpoint and report executive-summary guard."""
import re
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.llm.gemini_provider import GeminiProvider
from app.report_store import get_report, add_chat_message

router = APIRouter()


class ChatRequest(BaseModel):
    report_id: str
    messages: list[dict]


def _allowed_citations(report: dict) -> set[str]:
    allowed = set()
    for finding in report.get("findings", []):
        if finding.get("findingId"):
            allowed.add(str(finding["findingId"]))
        for evidence in finding.get("evidence", []):
            if evidence.get("node_id"):
                allowed.add(str(evidence["node_id"]))
    return allowed


def _strip_unknown_citations(text: str, report: dict) -> str:
    allowed = _allowed_citations(report)
    finding_refs = set(re.findall(r"\bF-\d{2}\b", text))
    node_refs = set(re.findall(r"\b(?:india|uk|us):[A-Za-z0-9_.-]+:[A-Za-z0-9_.-]+\b", text))
    for ref in finding_refs | node_refs:
        if ref not in allowed:
            text = text.replace(ref, "[citation omitted]")
    return text.strip()


@router.post("/api/chat")
def chat(req: ChatRequest):
    report = get_report(req.report_id)
    if not report:
        raise HTTPException(status_code=404, detail="REPORT_NOT_FOUND_OR_EXPIRED")

    user_messages = [m for m in req.messages if m.get("role") == "user"]
    if not user_messages:
        raise HTTPException(status_code=400, detail="MESSAGE_REQUIRED")
    question = str(user_messages[-1].get("content", "")).strip()
    if not question:
        raise HTTPException(status_code=400, detail="MESSAGE_REQUIRED")

    add_chat_message(req.report_id, "user", question)
    context = {
        "jurisdiction": report.get("jurisdiction"),
        "domain": report.get("domain"),
        "summary": report.get("summary"),
        "findings": report.get("findings", []),
        "missingClauses": report.get("missingClauses", []),
    }
    prompt = (
        "Answer only from this report context. Cite findings as [F-03] and statutes only by allowed node_id. "
        "Do not give legal advice. If the context does not cover the question, say 'The report doesn't cover that'. "
        "Keep the answer concise and stay within the report jurisdiction.\n\n"
        f"REPORT CONTEXT:\n{context}\n\nQUESTION:\n{question}"
    )
    answer = GeminiProvider().generate_text(
        prompt,
        system_prompt="You are a report-grounded contract assistant. Never invent facts, dates, numbers, law, or citations.",
    )
    if not answer:
        answer = "The report doesn't cover that. Gemini is unavailable; review the findings and evidence in the report."
    answer = _strip_unknown_citations(answer, report)
    add_chat_message(req.report_id, "assistant", answer)
    return {"answer": answer, "citations": sorted(_allowed_citations(report))}
