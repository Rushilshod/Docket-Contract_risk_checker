"""
Stage 2d — Lifecycle-stage tagging (signing / performance / termination).

Section 3: "rule-based lookup plus LLM fallback."
"""
from typing import Literal

Stage = Literal["signing", "performance", "termination"]

RULE_BASED_STAGE_MAP: dict[str, Stage] = {
    "Parties": "signing",
    "Signature Block": "signing",
    "Effective Date": "signing",
    "Governing Law": "signing",
    "Dispute Resolution": "signing",
    "Term & Termination": "termination",
    "Termination": "termination",
    "Auto-Renewal": "termination",
    "Return/Destruction of Materials on Termination": "termination",
    "Non-Solicitation": "termination",
    "Confidentiality": "performance",
    "Indemnification": "performance",
    "Limitation of Liability": "performance",
    "Data Protection": "performance",
    "Scope of Services": "performance",
    "Payment Terms": "performance",
    "Rent Amount & Due Date": "performance",
    "Security Deposit": "signing",
    "Maintenance Responsibility": "performance",
    "Utilities & Additional Charges": "performance",
    "Subletting Restrictions": "performance",
}


def tag_lifecycle_stage(clause_type: str, clause_text: str) -> Stage:
    """Use the rule-based classification first; fall back to a conservative default when unknown."""
    if clause_type in RULE_BASED_STAGE_MAP:
        return RULE_BASED_STAGE_MAP[clause_type]
    lowered = (clause_text or "").lower()
    if any(token in lowered for token in ["termination", "expire", "renew"]):
        return "termination"
    if any(token in lowered for token in ["effective date", "signature", "governing law"]):
        return "signing"
    return "performance"
