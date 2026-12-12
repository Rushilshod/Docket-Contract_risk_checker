"""
Drafting flow (Section 3): fixed-form guided interview per domain ->
assemble from a hand-vetted clause bank -> run through the identical
Stage 2-5 check pipeline used for Check.
"""
import json
import re

from app.config import CLAUSE_BANK_DIR, canonical_domain, canonical_jurisdiction, is_supported

JURISDICTION_DISPLAY = {
    "india": "India",
    "uk": "England and Wales (United Kingdom)",
    "us": "United States",
}

INTERVIEW_SCHEMAS: dict[str, list[dict]] = {
    "nda_service": [
        {"id": "party_a", "label": "Disclosing / hiring party name", "type": "text", "required": True},
        {"id": "party_b", "label": "Receiving / service-provider name", "type": "text", "required": True},
        {"id": "term_months", "label": "Initial term (months)", "type": "text", "required": True},
        {"id": "auto_renew", "label": "Auto-renew each term?", "type": "select", "options": ["Yes", "No"], "required": True},
        {"id": "scope", "label": "One-line scope of work / purpose", "type": "text", "required": True},
    ],
    "rental_tenancy": [
        {"id": "landlord", "label": "Landlord name", "type": "text", "required": True},
        {"id": "tenant", "label": "Tenant name", "type": "text", "required": True},
        {"id": "term_months", "label": "Tenancy length (months)", "type": "text", "required": True},
        {"id": "deposit_amount", "label": "Security deposit amount", "type": "text", "required": True},
        {"id": "renewal_notice_days", "label": "Notice period before renewal (days)", "type": "text", "required": True},
    ],
}

# Backwards-compatible mapping from legacy camelCase/short frontend keys.
FIELD_ALIASES: dict[str, tuple[str, ...]] = {
    "party_a": ("party_a", "partyA"),
    "party_b": ("party_b", "partyB"),
    "term_months": ("term_months", "term"),
    "auto_renew": ("auto_renew", "autoRenew"),
    "scope": ("scope",),
    "landlord": ("landlord",),
    "tenant": ("tenant",),
    "deposit_amount": ("deposit_amount", "deposit"),
    "renewal_notice_days": ("renewal_notice_days", "renewalNotice"),
}


def get_interview_schema(jurisdiction: str, domain: str) -> dict:
    """Return the canonical backend-owned interview schema for a jurisdiction x domain."""
    normalized_jurisdiction = canonical_jurisdiction(jurisdiction)
    normalized_domain = canonical_domain(domain)
    if not is_supported(normalized_jurisdiction, normalized_domain):
        raise ValueError(f"Unsupported jurisdiction/domain combination: {normalized_jurisdiction}/{normalized_domain}")
    return {
        "jurisdiction": normalized_jurisdiction,
        "domain": normalized_domain,
        "fields": INTERVIEW_SCHEMAS[normalized_domain],
    }


def _get_answer(answers: dict, canonical_key: str, default: str = "") -> str:
    if not isinstance(answers, dict):
        return default
    for key in FIELD_ALIASES.get(canonical_key, (canonical_key,)):
        val = answers.get(key)
        if val is not None and str(val).strip() != "":
            return str(val).strip()
    return default


def _normalize_yes_no(value: str, default: str = "No") -> str:
    cleaned = re.sub(r"\s+", " ", (value or "").strip()).lower()
    if cleaned in {"yes", "y", "true", "1"}:
        return "Yes"
    if cleaned in {"no", "n", "false", "0"}:
        return "No"
    return default


def _normalize_phrase(value: str, default: str, *, strip_leading_prepositions: bool = False) -> str:
    text = re.sub(r"\s+", " ", (value or "").strip())
    if not text:
        return default
    if strip_leading_prepositions:
        text = re.sub(
            r"^(?:the\s+services\s+relate\s+to|relates?\s+to|regarding|about|for|to)\b\s+",
            "",
            text,
            flags=re.IGNORECASE,
        ).strip()
    text = text.rstrip(" .;:,")
    # Collapse accidental consecutive duplicate words like "to to" or "the the".
    text = re.sub(r"\b([a-z0-9]+)\s+\1\b", r"\1", text, flags=re.IGNORECASE)
    return text or default


def load_clause_bank(jurisdiction: str, domain: str) -> dict:
    """
    Clause bank lives at data/clause_bank/<jurisdiction>__<domain>.json.

    TODO(human): every clause in the bank needs the same legal review as
    the graph edges (Section 7, item 1) — this is text that gets handed
    directly to a real person to sign, which is a higher real-world stake
    than a review flag (Section 7, item 6).
    """
    normalized_jurisdiction = canonical_jurisdiction(jurisdiction)
    normalized_domain = canonical_domain(domain)
    path = CLAUSE_BANK_DIR / f"{normalized_jurisdiction}__{normalized_domain}.json"
    with open(path) as f:
        return json.load(f)


def assemble_draft(jurisdiction: str, domain: str, answers: dict) -> str:
    """Build a deterministic draft from canonicalized interview answers with normalized wording."""
    normalized_jurisdiction = canonical_jurisdiction(jurisdiction)
    normalized_domain = canonical_domain(domain)
    jurisdiction_label = JURISDICTION_DISPLAY.get(normalized_jurisdiction, normalized_jurisdiction.title())

    if normalized_domain == "nda_service":
        party_a = _normalize_phrase(_get_answer(answers, "party_a"), "Party A (Disclosing / Hiring Party)")
        party_b = _normalize_phrase(_get_answer(answers, "party_b"), "Party B (Receiving / Service Provider)")
        term_months = _normalize_phrase(_get_answer(answers, "term_months"), "12")
        auto_renew = _normalize_yes_no(_get_answer(answers, "auto_renew"), default="No")
        scope = _normalize_phrase(
            _get_answer(answers, "scope"),
            "the engagement described in the statement of work",
            strip_leading_prepositions=True,
        )
        renewal_sentence = (
            f"AUTO-RENEWAL. Auto-renewal is {auto_renew}; upon expiry of the initial {term_months}-month term, "
            "this agreement shall automatically renew for successive terms unless either party gives prior written notice."
            if auto_renew == "Yes"
            else f"AUTO-RENEWAL. Auto-renewal is {auto_renew}; this agreement shall expire at the end of the {term_months}-month term unless extended in writing."
        )
        clauses = [
            f"PARTIES. This Agreement is entered into between {party_a} (\"Disclosing/Hiring Party\") and {party_b} (\"Receiving/Service Provider\").",
            f"SCOPE. The services relate to {scope}.",
            "CONFIDENTIALITY. The receiving party shall keep confidential information strictly confidential and use it solely for the agreed scope.",
            f"TERM. This agreement shall commence on the date of signing and continue for {term_months} months.",
            renewal_sentence,
            f"GOVERNING LAW. This agreement shall be governed by the laws of {jurisdiction_label}.",
        ]
    else:
        landlord = _normalize_phrase(_get_answer(answers, "landlord"), "Landlord")
        tenant = _normalize_phrase(_get_answer(answers, "tenant"), "Tenant")
        term_months = _normalize_phrase(_get_answer(answers, "term_months"), "11")
        deposit_amount = _normalize_phrase(_get_answer(answers, "deposit_amount"), "0")
        renewal_notice_days = _normalize_phrase(_get_answer(answers, "renewal_notice_days"), "30")
        clauses = [
            f"PARTIES. This Tenancy Agreement is made between {landlord} (\"Landlord\") and {tenant} (\"Tenant\").",
            f"TENANCY TERM. The landlord grants the tenant possession of the premises for an initial term of {term_months} months.",
            f"DEPOSIT. Security deposit is {deposit_amount}, refundable upon peaceful handover subject to lawful deductions.",
            f"RENEWAL NOTICE. Renewal notice shall be given {renewal_notice_days} days in advance of term expiry.",
            f"GOVERNING LAW. This agreement shall be governed by the laws of {jurisdiction_label}.",
        ]
    assembled = "\n\n".join(clauses)
    return re.sub(r"\b([a-zA-Z]+)\s+\1\b", r"\1", assembled, flags=re.IGNORECASE)
