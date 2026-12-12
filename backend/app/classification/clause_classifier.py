"""
Stage 2a — Clause-type classification.

Legal-BERT (nlpaueb/legal-bert-base-uncased) fine-tuned on CUAD, per
Section 3. This module only defines the interface; the actual fine-tuning
is a training job (Section 8, weeks 3-4), not something to run inline in
the API request path.
"""
from dataclasses import dataclass
from typing import List

from app.config import CLAUSE_CLASSIFIER_BASE_MODEL
from app.ingestion.segmenter import RawClause


@dataclass
class ClassifiedClause:
    index: int
    clause_type: str  # e.g. "Confidentiality", "Indemnification", ...
    confidence: float
    text: str


CLAUSE_TYPE_KEYWORDS: list[tuple[str, tuple[str, ...]]] = [
    ("Confidentiality", ("confidential", "non-disclosure", "nondisclosure", "trade secret", "proprietary information")),
    ("Return/Destruction of Materials on Termination", ("return or destroy", "return of materials", "destruction of materials", "return all confidential")),
    ("Non-Solicitation", ("non-solicitation", "non solicitation", "solicit any employee", "solicit any customer")),
    ("Indemnification", ("indemnif", "hold harmless")),
    ("Limitation of Liability", ("limitation of liability", "aggregate liability", "consequential damages", "indirect damages", "liable for")),
    ("Dispute Resolution", ("arbitration", "dispute resolution", "arbitral", "mediation", "seat of arbitration")),
    ("Governing Law", ("governing law", "governed by the laws", "courts of", "exclusive jurisdiction", "jurisdiction of")),
    ("Data Protection", ("personal data", "data protection", "data fiduciary", "data principal", "dpdp", "gdpr")),
    ("Auto-Renewal", ("auto-renew", "auto renew", "automatically renew", "evergreen")),
    ("Security Deposit", ("security deposit", "deposit protection", "refundable deposit", "tenancy deposit")),
    ("Rent Amount & Due Date", ("monthly rent", "rent amount", "pay rent", "rent payable", "due date of rent")),
    ("Maintenance Responsibility", ("maintenance", "repairs", "repairing obligation", "structural repair", "wear and tear")),
    ("Utilities & Additional Charges", ("utilities", "electricity", "water charges", "maintenance charges")),
    ("Subletting Restrictions", ("sublet", "sub-let", "sublease", "assign or sublet")),
    ("Payment Terms", ("payment", "invoice", "fees", "consideration", "compensation", "late payment")),
    ("Scope of Services", ("scope of services", "services relate to", "deliverables", "statement of work", "premises")),
    ("Term & Termination", ("termination", "terminate this agreement", "notice period", "initial term", "tenancy term", "commence on", "expire")),
    ("Parties", ("this agreement is entered into", "this tenancy agreement is made", "between", "landlord", "tenant")),
]


class ClauseClassifier:
    def __init__(self, model_path: str = CLAUSE_CLASSIFIER_BASE_MODEL):
        self.model_path = model_path
        self._model = None

    def classify(self, clauses: List[RawClause]) -> List[ClassifiedClause]:
        """Use a deterministic keyword/heading classifier covering all checklist clause types."""
        results: list[ClassifiedClause] = []
        for clause in clauses:
            text = (clause.text or "").lower()
            clause_type = "General"
            confidence = 0.6
            for candidate_type, keywords in CLAUSE_TYPE_KEYWORDS:
                if any(kw in text for kw in keywords):
                    clause_type = candidate_type
                    confidence = 0.8
                    break
            results.append(
                ClassifiedClause(
                    index=clause.index,
                    clause_type=clause_type,
                    confidence=confidence,
                    text=clause.text,
                )
            )
        return results
