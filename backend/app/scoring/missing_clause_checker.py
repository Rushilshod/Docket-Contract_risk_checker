"""
Missing-clause detection (Section 3/4): compare classified clauses against
a jurisdiction x domain checklist.
"""
import json

from app.config import CHECKLISTS_DIR, canonical_domain, canonical_jurisdiction


def load_checklist(jurisdiction: str, domain: str) -> list[str]:
    """
    Checklists live at data/checklists/<jurisdiction>__<domain>.json as a
    flat list of required clause types.

    TODO(human): these checklists need the same legal review as the graph
    edges (Section 7, item 1) before they're trustworthy — a starter/
    placeholder checklist ships in data/checklists/, but treat it as a
    draft, not a source of truth.
    """
    normalized_jurisdiction = canonical_jurisdiction(jurisdiction)
    normalized_domain = canonical_domain(domain)
    path = CHECKLISTS_DIR / f"{normalized_jurisdiction}__{normalized_domain}.json"
    with open(path) as f:
        return json.load(f)["required_clause_types"]


CLAUSE_SATISFACTION_ALIASES: dict[str, set[str]] = {
    "Term & Termination": {"Term & Termination", "Termination", "Termination & Notice Period", "Term & Renewal", "Auto-Renewal"},
    "Termination & Notice Period": {"Termination & Notice Period", "Term & Termination", "Termination", "Term & Renewal"},
    "Term & Renewal": {"Term & Renewal", "Term & Termination", "Termination", "Auto-Renewal", "Termination & Notice Period"},
    "Governing Law": {"Governing Law"},
    "Governing Law (England & Wales / Scotland / NI)": {"Governing Law", "Governing Law (England & Wales / Scotland / NI)"},
    "Governing Law (state-specific)": {"Governing Law", "Governing Law (state-specific)"},
    "Dispute Resolution": {"Dispute Resolution", "Dispute Resolution / Arbitration"},
    "Dispute Resolution / Arbitration": {"Dispute Resolution", "Dispute Resolution / Arbitration"},
    "Deposit Protection Scheme Reference": {"Deposit Protection Scheme Reference", "Security Deposit"},
    "Repairing Obligations": {"Repairing Obligations", "Maintenance Responsibility"},
}


def find_missing_clauses(jurisdiction: str, domain: str, present_clause_types: set[str]) -> list[str]:
    """Return each required checklist item not matched by any found clause type, at most once."""
    required = load_checklist(jurisdiction, domain)
    present_normalized = {c.strip() for c in present_clause_types if c}
    missing: list[str] = []
    seen: set[str] = set()
    for item in required:
        if item in seen:
            continue
        seen.add(item)
        aliases = CLAUSE_SATISFACTION_ALIASES.get(item, {item})
        if not (aliases & present_normalized):
            missing.append(item)
    return missing
