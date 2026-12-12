"""
Shared report serializer used by both /api/check and /api/draft so summary counts,
findings, evidence, and missing clauses are always derived consistently from one source.
"""
from datetime import datetime, timezone

from app.scoring.taxonomy import category_for, confidence_band, rule_type_for


def _normalize_stage_name(stage: str) -> str:
    if stage == "signing":
        return "Signing"
    if stage == "performance":
        return "Performance"
    if stage == "termination":
        return "Termination"
    return (stage or "performance").title()


def _format_citation_label(citation: dict | None) -> str | None:
    if not citation:
        return None
    node_id = citation.get("node_id") or citation.get("section_id")
    act_short = citation.get("act_short") or citation.get("act") or ""
    section_id = citation.get("section_id") or ""
    title = citation.get("title") or ""
    if act_short and section_id and title:
        return f"{act_short} s.{section_id} — {title} ({node_id})"
    if title and node_id:
        return f"{title} ({node_id})"
    return node_id or title or None


def serialize_report(result, jurisdiction: str, domain: str) -> dict:
    stages: dict[str, list[dict]] = {"Signing": [], "Performance": [], "Termination": []}
    findings: list[dict] = []

    for idx, flag in enumerate(result.flags, start=1):
        stage_name = _normalize_stage_name(flag.get("lifecycle_stage", "performance"))
        evidence = []
        for ev in flag.get("evidence") or []:
            evidence.append(
                {
                    "node_id": ev.get("node_id"),
                    "act": ev.get("act") or "",
                    "act_short": ev.get("act_short") or "",
                    "section": ev.get("section_id") or "",
                    "extent": ev.get("extent") or "",
                    "title": ev.get("title") or "",
                    "text": ev.get("text") or "",
                }
            )
        top_citation = (flag.get("citation") or (evidence[0] if evidence else None))
        confidence = float(flag.get("confidence", 0.5))
        confidence_meta = confidence_band(confidence)
        entry = {
            "id": f"F-{idx:02d}",
            "findingId": f"F-{idx:02d}",
            "clauseIndex": int(flag.get("clause_index", 0)),
            "ruleId": flag.get("rule_id") or "GENERAL_FLAG",
            "category": category_for(flag.get("rule_id") or "", flag.get("clause_type") or ""),
            "ruleType": rule_type_for(flag.get("rule_id") or ""),
            "severity": flag["severity"],
            "title": flag["title"],
            "clauseType": flag.get("clause_type") or flag["title"],
            "body": flag["body"],
            "clauseQuote": flag.get("clause_quote") or flag["body"],
            "explanation": flag.get("explanation") or flag["body"],
            "suggestedAsk": flag.get("suggested_ask") or "",
            "recommendation": flag.get("recommendation") or flag.get("explanation") or flag["body"],
            "explanationSource": flag.get("explanation_source") or "deterministic",
            "confidence": confidence,
            "confidenceBand": confidence_meta["band"],
            "confidenceReason": confidence_meta["reason"],
            "partyAffected": flag.get("disadvantaged_party") or "Both parties",
            "stage": stage_name,
            "citationLabel": _format_citation_label(top_citation),
            "citationText": (top_citation.get("text") if top_citation else None),
            "citationNodeId": (top_citation.get("node_id") if top_citation else None),
            "evidence": evidence,
        }
        findings.append(entry)
        stages.setdefault(stage_name, []).append(entry)

    missing_items = [
        {
            "id": f"M-{idx:02d}",
            "clauseType": clause_type,
            "severity": "missing",
            "title": f"Missing clause: {clause_type}",
            "explanation": f"Expected '{clause_type}' clause for {jurisdiction.upper()} {domain.replace('_', ' ')} was not detected in this contract.",
        }
        for idx, clause_type in enumerate(result.missing_clauses, start=1)
    ]

    high = sum(1 for item in findings if item["severity"] == "high")
    medium = sum(1 for item in findings if item["severity"] == "medium")
    missing = len(missing_items)
    ok = int(getattr(result, "ok_clauses_count", 0))

    return {
        "jurisdiction": jurisdiction,
        "domain": domain,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "checklistCount": int(getattr(result, "checklist_count", missing)),
        "summary": {
            "high": high,
            "medium": medium,
            "missing": missing,
            "ok": ok,
        },
        "findings": findings,
        "missingClauses": missing_items,
        "stages": stages,
    }
