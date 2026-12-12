"""
Risk scoring + explanation (Section 3). Two distinct paths:
1. Deterministic rule-based risk scoring (never LLM-scored).
2. Grounded plain-English explanation (LLM optional, strictly 2 sentences, post-generation citation guard).
"""
from dataclasses import dataclass, field
import re

from app.llm.gemini_client import generate_text


@dataclass
class RiskFlag:
    clause_index: int
    rule_id: str
    clause_type: str
    severity: str  # "high" | "medium" | "low" (never "missing" for a present clause)
    title: str
    body: str
    confidence: float
    risk_allocation_standard: str | None  # control / foreseeability / reliance
    disadvantaged_party: str | None
    citation: dict | None  # top evidence dict
    evidence: list[dict] = field(default_factory=list)
    clause_quote: str = ""


_RULE_TEMPLATES: dict[str, tuple[str, str]] = {
    "CONF_BROAD_OBLIGATION": (
        "Broad confidentiality wording without defined exclusions or an expiry period can restrict ordinary business operations.",
        "Ask to add standard public-domain and prior-knowledge exclusions plus a fixed confidentiality term (such as 3-5 years).",
    ),
    "TERM_AUTO_RENEWAL": (
        "Automatic renewal can lock you into another full term if a cancellation notice window is missed.",
        "Ask for written renewal reminders and an explicit opt-in or a short 15-30 day cancellation notice window.",
    ),
    "TERM_NO_NOTICE_PERIOD": (
        "Unclear termination notice timing leaves either party exposed to abrupt exit or dispute over notice validity.",
        "Ask to specify an exact written notice period (such as 30 days) and clear grounds for termination.",
    ),
    "INDEM_UNCAPPED": (
        "An uncapped indemnity shifts unlimited third-party claim exposure onto one party regardless of fault proportionality.",
        "Ask to cap indemnity liability to fees paid or an agreed amount and exclude losses caused by the other party.",
    ),
    "INDEM_REVIEW": (
        "Indemnification obligations allocation should match who controls the underlying risk.",
        "Ask to make indemnities mutual and subject to prompt notice and defense-control rights.",
    ),
    "LIAB_UNFAIR_EXCLUSION": (
        "Attempting to exclude all liability may be unenforceable under consumer or unfair-terms statutes.",
        "Ask to carve out statutory non-excludable liabilities and set a balanced mutual liability cap.",
    ),
    "LIAB_NO_CAP": (
        "Without an express liability cap, damages for breach could far exceed the value of the contract.",
        "Ask to cap aggregate liability to total fees paid in the preceding 12 months.",
    ),
    "RESTRAINT_OF_TRADE": (
        "Overbroad non-compete or non-solicitation restrictions risk invalidity as an unlawful restraint of trade.",
        "Ask to narrow any non-solicitation strictly to direct project personnel for a reasonable post-term window, or remove post-term restraints.",
    ),
    "RENT_DEPOSIT_REFUND_GAP": (
        "Missing refund timelines or vague deduction rules often trigger security-deposit disputes at handover.",
        "Ask to specify the exact refund deadline (such as 14-30 days after handover) and require itemized receipts for deductions.",
    ),
    "RENT_REPAIR_AMBIGUITY": (
        "Ambiguous repair obligations can push major structural maintenance costs onto the tenant.",
        "Ask to separate structural repairs (landlord) from routine minor upkeep and fair wear and tear (tenant).",
    ),
    "DATA_PRIVACY_COMPLIANCE": (
        "Processing personal data without clear purpose, security, and deletion terms creates statutory compliance exposure.",
        "Ask to specify lawful processing scope, breach-notification timing, and deletion/return on termination.",
    ),
    "DISPUTE_ONE_SIDED_FORUM": (
        "Unclear or unilateral dispute-resolution wording can force costly litigation in an inconvenient forum.",
        "Ask to state a neutral seat/court jurisdiction and a clear pre-litigation notice or arbitration mechanism.",
    ),
}

_CROSS_JURISDICTION_MARKERS = {
    "india": ("consumer rights act", "unfair contract terms act", "housing act", "renters' rights", "tenant fees act", "ucc "),
    "uk": ("indian contract act", "karnataka", "dpdp", "arbitration and conciliation act, 1996", "indian stamp act"),
    "us": ("indian contract act", "karnataka", "consumer rights act 2015", "housing act 1988"),
}


def score_clause_risk(
    clause_text: str,
    clause_type: str,
    grounding: list[dict],
    clause_index: int = 0,
) -> RiskFlag:
    """Evaluate a present clause deterministically; present clauses are never tagged 'missing'."""
    text = (clause_text or "").lower()
    evidence = [dict(item) for item in (grounding or [])]
    citation = evidence[0] if evidence else None

    severity = "low"
    rule_id = f"{re.sub(r'[^A-Z0-9]+', '_', clause_type.upper()).strip('_')}_OK"
    standard = "control"
    disadvantaged = None
    title = f"{clause_type} clause reviewed"
    body = f"The {clause_type.lower()} clause was reviewed with no material risk trigger detected."
    confidence = 0.72

    if any(tok in text for tok in ["restraint of trade", "non-compete", "non compete", "non-solicitation", "non solicitation"]):
        severity = "high"
        rule_id = "RESTRAINT_OF_TRADE"
        standard = "control"
        disadvantaged = "service provider / employee"
        title = "Restrictive covenant / restraint of trade risk"
        body = "Restrictive covenants may limit lawful trade or hiring beyond enforceable statutory bounds."
        confidence = 0.82
    elif clause_type == "Confidentiality" or any(tok in text for tok in ["confidential", "non-disclosure", "nondisclosure", "trade secret"]):
        has_exclusions = any(tok in text for tok in ["public domain", "exception", "excluding", "publicly available"])
        has_duration = bool(re.search(r"\b\d+\s*(?:year|years|month|months)\b", text))
        if not has_exclusions or not has_duration:
            severity = "high"
            rule_id = "CONF_BROAD_OBLIGATION"
            standard = "reliance"
            disadvantaged = "receiving party"
            title = "Broad confidentiality obligation without clear exclusions or duration"
            body = "Confidentiality clause omits standard exceptions or a fixed survival duration."
            confidence = 0.8
    elif clause_type in {"Auto-Renewal", "Term & Termination"} and any(tok in text for tok in ["auto-renew", "auto renew", "automatically renew", "evergreen"]):
        if "auto-renewal is no" not in text and "does not auto-renew" not in text:
            has_notice = bool(re.search(r"\b\d+\s*days?\b", text))
            severity = "medium" if has_notice else "high"
            rule_id = "TERM_AUTO_RENEWAL"
            standard = "foreseeability"
            disadvantaged = "counterparty"
            title = "Automatic renewal clause requires cancellation tracking"
            body = "Agreement renews automatically unless cancelled within the specified notice window."
            confidence = 0.78
    elif clause_type in {"Term & Termination", "Termination"}:
        if "notice" not in text and "expire" not in text:
            severity = "medium"
            rule_id = "TERM_NO_NOTICE_PERIOD"
            standard = "control"
            disadvantaged = "counterparty"
            title = "No clear termination notice period specified"
            body = "Termination clause does not specify a clear advance notice period."
            confidence = 0.74
    elif clause_type == "Indemnification" or "indemn" in text:
        has_cap = any(tok in text for tok in ["cap", "capped", "exceed", "maximum liability", "limited to"])
        severity = "high" if not has_cap else "medium"
        rule_id = "INDEM_UNCAPPED" if not has_cap else "INDEM_REVIEW"
        standard = "control"
        disadvantaged = "indemnifying party"
        title = "Indemnification without stated liability cap" if not has_cap else "Indemnification allocation requires review"
        body = "Indemnity clause may expose the indemnifying party to broad third-party loss."
        confidence = 0.79 if not has_cap else 0.68
    elif clause_type == "Limitation of Liability" or "liability" in text:
        if any(tok in text for tok in ["exclude all liability", "no liability whatsoever", "not be liable under any circumstances"]):
            severity = "high"
            rule_id = "LIAB_UNFAIR_EXCLUSION"
            standard = "reliance"
            disadvantaged = "customer / counterparty"
            title = "Blanket liability exclusion may breach statutory unfair-terms rules"
            body = "Clause attempts a blanket exclusion of liability without statutory carve-outs."
            confidence = 0.81
        elif not any(tok in text for tok in ["cap", "limited to", "exceed"]):
            severity = "medium"
            rule_id = "LIAB_NO_CAP"
            standard = "foreseeability"
            disadvantaged = "counterparty"
            title = "Limitation of liability lacks an explicit monetary cap"
            body = "Liability clause does not specify an aggregate monetary cap."
            confidence = 0.72
    elif clause_type == "Security Deposit" or "deposit" in text:
        if "refund" not in text or not re.search(r"\b\d+\s*days?\b", text):
            severity = "medium"
            rule_id = "RENT_DEPOSIT_REFUND_GAP"
            standard = "reliance"
            disadvantaged = "tenant"
            title = "Security deposit refund timeline or conditions unclear"
            body = "Deposit wording omits a clear refund deadline or itemized deduction rules."
            confidence = 0.75
    elif clause_type == "Maintenance Responsibility" or "repair" in text:
        if "structural" not in text and "wear and tear" not in text:
            severity = "medium"
            rule_id = "RENT_REPAIR_AMBIGUITY"
            standard = "control"
            disadvantaged = "tenant"
            title = "Repair and maintenance split is ambiguous"
            body = "Clause does not clearly distinguish structural repairs from normal wear and tear."
            confidence = 0.71
    elif clause_type == "Data Protection" or "personal data" in text:
        severity = "medium"
        rule_id = "DATA_PRIVACY_COMPLIANCE"
        standard = "reliance"
        disadvantaged = "data principal / disclosing party"
        title = "Personal data processing obligations require statutory check"
        body = "Data handling clause should align with applicable data-protection requirements."
        confidence = 0.73
    elif clause_type == "Dispute Resolution":
        if not any(tok in text for tok in ["seat", "arbitrat", "court", "jurisdiction"]):
            severity = "medium"
            rule_id = "DISPUTE_ONE_SIDED_FORUM"
            standard = "foreseeability"
            disadvantaged = "counterparty"
            title = "Dispute resolution forum or arbitration seat unclear"
            body = "Dispute resolution clause does not state a clear forum or arbitration seat."
            confidence = 0.7

    return RiskFlag(
        clause_index=clause_index,
        rule_id=rule_id,
        clause_type=clause_type,
        severity=severity,
        title=title,
        body=body,
        confidence=confidence,
        risk_allocation_standard=standard,
        disadvantaged_party=disadvantaged,
        citation=citation,
        evidence=evidence,
        clause_quote=clause_text,
    )


def _grounding_context(grounding: list[dict] | None) -> str:
    if not grounding:
        return "NO_STATUTORY_GROUNDING_FOUND"

    snippets: list[str] = []
    for item in grounding[:3]:
        node_id = item.get("node_id") or item.get("section_id") or "unknown"
        act = item.get("act") or item.get("act_short") or ""
        title = item.get("title") or ""
        text = item.get("text") or ""
        snippet = (text[:260] + "...") if len(text) > 260 else text
        header = f"[{node_id}] {act} — {title}".strip(" —")
        snippets.append(f"- {header}: {snippet}")
    return "\n".join(snippets)


def _split_sentences(text: str) -> list[str]:
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s.strip()]


def _validate_gemini_explanation(
    model_text: str | None,
    grounding: list[dict],
    jurisdiction: str,
) -> str | None:
    if not model_text or not model_text.strip():
        return None
    cleaned = re.sub(r"\s+", " ", model_text).strip()
    if len(cleaned) > 480:
        return None
    sentences = _split_sentences(cleaned)
    if not sentences or len(sentences) > 2:
        return None

    lowered = cleaned.lower()
    if any(
        bad in lowered
        for bad in (
            "is flagged as high risk",
            "is flagged as medium risk",
            "treated as low concern",
            "sample text",
            "as an ai",
            "i cannot provide legal advice",
        )
    ):
        return None

    for marker in _CROSS_JURISDICTION_MARKERS.get(jurisdiction, ()):
        if marker in lowered:
            return None

    allowed_node_ids = {item.get("node_id") for item in grounding if item.get("node_id")}
    # Check any explicit node_ids cited in the response.
    cited_nodes = re.findall(r"\b(?:india|uk|us):[A-Za-z0-9_.-]+:[A-Za-z0-9_.-]+\b", cleaned)
    if any(cid not in allowed_node_ids for cid in cited_nodes):
        return None

    if not allowed_node_ids:
        # Must not invent statutory section citations when grounding is empty.
        if re.search(r"\b(?:section|s\.)\s+\d+", lowered):
            return None

    return cleaned


def _deterministic_explanation(risk_flag: RiskFlag, grounding: list[dict]) -> tuple[str, str]:
    why, ask = _RULE_TEMPLATES.get(
        risk_flag.rule_id,
        (
            f"This {risk_flag.clause_type.lower()} wording directly shapes risk allocation for {risk_flag.disadvantaged_party or 'the parties'}.",
            f"Ask to clarify scope, timelines, and mutual obligations in the {risk_flag.clause_type.lower()} clause.",
        ),
    )
    if grounding:
        top = grounding[0]
        ref = top.get("node_id") or top.get("section_id")
        act = top.get("act_short") or top.get("act") or ""
        grounding_note = f" (grounded in {act} [{ref}])." if act else f" (grounded in [{ref}])."
        why_sentence = why.rstrip(".") + grounding_note
    else:
        why_sentence = why.rstrip(".") + " (no statutory grounding found in the current corpus)."
    return why_sentence, ask


def generate_plain_english_explanation(
    risk_flag: RiskFlag,
    grounding: list[dict] | None = None,
    *,
    jurisdiction: str = "india",
) -> dict[str, str]:
    """
    Generate at most 2 concise sentences (why it matters + what to ask for),
    citing only provided evidence node_ids and falling back deterministically if rejected.
    """
    evidence = grounding or risk_flag.evidence or []
    det_why, det_ask = _deterministic_explanation(risk_flag, evidence)
    fallback_text = f"{det_why} {det_ask}"

    grounding_text = _grounding_context(evidence)
    allowed_ids = ", ".join(item["node_id"] for item in evidence if item.get("node_id")) or "NONE"

    model_text = generate_text(
        (
            f"Issue: {risk_flag.title}\n"
            f"Affected party: {risk_flag.disadvantaged_party or 'counterparty'}\n"
            f"Clause excerpt: {(risk_flag.clause_quote or risk_flag.body)[:300]}\n"
            f"Allowed node_ids: {allowed_ids}\n"
            f"Evidence:\n{grounding_text}\n\n"
            "Write EXACTLY 2 short plain-English sentences: "
            "Sentence 1 explains why this issue matters for the affected party (citing an allowed node_id only if relevant, or saying no statutory grounding found if NONE). "
            "Sentence 2 states what specific change to ask for."
        ),
        system_prompt=(
            "You are a contract-analysis assistant. Output at most 2 plain-English sentences, "
            "no markdown, no bullet points, do not repeat the severity badge label, and never cite "
            "any statute or node_id outside the Allowed node_ids list."
        ),
    )

    validated = _validate_gemini_explanation(model_text, evidence, jurisdiction)
    if validated:
        sentences = _split_sentences(validated)
        ask_part = sentences[1] if len(sentences) > 1 else det_ask
        return {
            "explanation": validated,
            "suggested_ask": ask_part,
            "source": "gemini",
        }

    return {
        "explanation": fallback_text,
        "suggested_ask": det_ask,
        "source": "deterministic",
    }
