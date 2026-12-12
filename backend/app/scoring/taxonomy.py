"""Controlled finding taxonomy for Docket report serialization and UI grouping."""

CATEGORY_BY_RULE = {
    "CONF_BROAD_OBLIGATION": "Confidentiality & IP",
    "TERM_AUTO_RENEWAL": "Term & Renewal",
    "TERM_NO_NOTICE_PERIOD": "Termination",
    "INDEM_UNCAPPED": "Liability & Indemnity",
    "INDEM_REVIEW": "Liability & Indemnity",
    "LIAB_UNFAIR_EXCLUSION": "Liability & Indemnity",
    "LIAB_NO_CAP": "Liability & Indemnity",
    "RESTRAINT_OF_TRADE": "Statutory Conflict",
    "RENT_DEPOSIT_REFUND_GAP": "Rent, Deposit & Repairs",
    "RENT_REPAIR_AMBIGUITY": "Rent, Deposit & Repairs",
    "DATA_PRIVACY_COMPLIANCE": "Data & Privacy",
    "DISPUTE_ONE_SIDED_FORUM": "Governing Law & Disputes",
}

RULE_TYPE_BY_ID = {
    "CONF_BROAD_OBLIGATION": "One-sided",
    "TERM_AUTO_RENEWAL": "Auto-renewal trap",
    "TERM_NO_NOTICE_PERIOD": "Missing clause",
    "INDEM_UNCAPPED": "One-sided",
    "INDEM_REVIEW": "One-sided",
    "LIAB_UNFAIR_EXCLUSION": "Void/unfair term",
    "LIAB_NO_CAP": "One-sided",
    "RESTRAINT_OF_TRADE": "Statutory conflict",
    "RENT_DEPOSIT_REFUND_GAP": "Missing clause",
    "RENT_REPAIR_AMBIGUITY": "Ambiguity",
    "DATA_PRIVACY_COMPLIANCE": "Statutory conflict",
    "DISPUTE_ONE_SIDED_FORUM": "Ambiguity",
}


def category_for(rule_id: str, clause_type: str = "") -> str:
    if rule_id in CATEGORY_BY_RULE:
        return CATEGORY_BY_RULE[rule_id]
    lowered = (clause_type or "").lower()
    if "rent" in lowered or "deposit" in lowered or "repair" in lowered:
        return "Rent, Deposit & Repairs"
    if "confidential" in lowered or "ip" in lowered:
        return "Confidentiality & IP"
    if "termination" in lowered or "term" in lowered:
        return "Termination"
    if "indemn" in lowered or "liability" in lowered:
        return "Liability & Indemnity"
    if "payment" in lowered or "fee" in lowered:
        return "Payment & Fees"
    if "govern" in lowered or "dispute" in lowered:
        return "Governing Law & Disputes"
    if "data" in lowered:
        return "Data & Privacy"
    return "Statutory Conflict"


def rule_type_for(rule_id: str) -> str:
    return RULE_TYPE_BY_ID.get(rule_id, "Ambiguity")


def confidence_band(confidence: float) -> dict:
    value = float(confidence or 0)
    if value >= 0.78:
        return {"band": "Strong", "reason": "Multiple deterministic triggers match this clause."}
    if value >= 0.65:
        return {"band": "Medium", "reason": "A relevant keyword/rule matched, but the clause context should be checked."}
    return {"band": "Weak", "reason": "Limited context or no strong rule trigger was found."}
