"""
Pipeline orchestration (Section 3): the exact same Stage 2-5 sequence is
used for both Check and Draft, so it lives in one place and both API
routes call it.
"""
from dataclasses import dataclass, field
import re

from app.classification.clause_classifier import ClauseClassifier
from app.classification.lifecycle_tagger import tag_lifecycle_stage
from app.config import canonical_domain, canonical_jurisdiction, is_supported
from app.graph.build_dynamic_graph import (
    commit_edges, extract_dynamic_edges, load_static_subgraph, merge_contract_clauses,
)
from app.ingestion.segmenter import segment_into_clauses
from app.retrieval.hybrid_retriever import retrieve_grounding
from app.scoring.missing_clause_checker import find_missing_clauses, load_checklist
from app.scoring.risk_scorer import generate_plain_english_explanation, score_clause_risk


@dataclass
class PipelineResult:
    jurisdiction: str
    domain: str
    flags: list[dict]
    missing_clauses: list[str]
    checklist_count: int = 0
    ok_clauses_count: int = 0
    total_clauses_count: int = 0
    assessed_clauses: list[dict] = field(default_factory=list)


_classifier = ClauseClassifier()


def _merge_evidence(existing: list[dict], incoming: list[dict]) -> list[dict]:
    merged: dict[str, dict] = {}
    for item in existing + incoming:
        nid = item.get("node_id") or item.get("section_id")
        if nid and nid not in merged:
            merged[nid] = item
    return list(merged.values())


def dedupe_findings(findings: list[dict]) -> list[dict]:
    """
    Deduplicate findings by (clause_index, rule_id), merging evidence[] lists,
    and collapse exact-duplicate (rule_id, normalized_quote) cards.
    """
    by_clause_rule: dict[tuple[int, str], dict] = {}
    for item in findings:
        key = (int(item["clause_index"]), str(item["rule_id"]))
        if key not in by_clause_rule:
            by_clause_rule[key] = dict(item)
            by_clause_rule[key]["evidence"] = list(item.get("evidence") or [])
        else:
            by_clause_rule[key]["evidence"] = _merge_evidence(
                by_clause_rule[key]["evidence"],
                list(item.get("evidence") or []),
            )

    by_rule_quote: dict[tuple[str, str], dict] = {}
    for item in by_clause_rule.values():
        norm_quote = re.sub(r"\s+", " ", (item.get("clause_quote") or item.get("body") or "").strip().lower())
        rq_key = (str(item["rule_id"]), norm_quote)
        if rq_key not in by_rule_quote:
            by_rule_quote[rq_key] = item
        else:
            by_rule_quote[rq_key]["evidence"] = _merge_evidence(
                by_rule_quote[rq_key]["evidence"],
                item["evidence"],
            )

    return list(by_rule_quote.values())


def run_pipeline(contract_text: str, jurisdiction: str, domain: str) -> PipelineResult:
    """Run the contract pipeline with deterministic scoring and grounded retrieval."""
    jurisdiction = canonical_jurisdiction(jurisdiction)
    domain = canonical_domain(domain)

    if not is_supported(jurisdiction, domain):
        raise ValueError(f"Unsupported jurisdiction/domain combination: {jurisdiction}/{domain}")

    clauses = segment_into_clauses(contract_text)
    if not clauses:
        clauses = [type("C", (), {"index": 0, "heading": None, "text": contract_text, "start_char": 0, "end_char": len(contract_text)})()]

    classified = _classifier.classify(clauses)
    present_types = {entry.clause_type for entry in classified if entry.clause_type != "General"}

    graph = load_static_subgraph(jurisdiction)
    graph = merge_contract_clauses(graph, classified)

    dynamic_edges = extract_dynamic_edges(contract_text, jurisdiction)
    if dynamic_edges:
        graph = commit_edges(graph, dynamic_edges, expected_jurisdiction=jurisdiction)

    checklist = load_checklist(jurisdiction, domain)
    missing_clauses = find_missing_clauses(jurisdiction, domain, present_types)

    raw_flags: list[dict] = []
    ok_clauses_count = 0
    assessed_clauses: list[dict] = []

    for clause in classified:
        stage = tag_lifecycle_stage(clause.clause_type, clause.text)
        risk_flag = score_clause_risk(
            clause.text,
            clause.clause_type,
            [],
            clause_index=clause.index,
        )

        assessed_clauses.append(
            {
                "clause_index": clause.index,
                "clause_type": clause.clause_type,
                "severity": risk_flag.severity,
                "rule_id": risk_flag.rule_id,
                "stage": stage,
            }
        )

        if risk_flag.severity == "low":
            ok_clauses_count += 1
            continue

        clause_type_node = f"clause_type:{clause.clause_type.lower().replace(' ', '_')}"
        grounding = retrieve_grounding(graph, jurisdiction, clause.text, clause_type_node, top_k=3)
        risk_flag.evidence = [dict(item) for item in grounding]
        risk_flag.citation = risk_flag.evidence[0] if risk_flag.evidence else None

        exp = generate_plain_english_explanation(risk_flag, grounding, jurisdiction=jurisdiction)
        raw_flags.append(
            {
                "clause_index": risk_flag.clause_index,
                "rule_id": risk_flag.rule_id,
                "clause_type": risk_flag.clause_type,
                "severity": risk_flag.severity,
                "title": risk_flag.title,
                "body": risk_flag.body,
                "clause_quote": risk_flag.clause_quote,
                "confidence": risk_flag.confidence,
                "risk_allocation_standard": risk_flag.risk_allocation_standard,
                "disadvantaged_party": risk_flag.disadvantaged_party,
                "citation": risk_flag.citation,
                "evidence": risk_flag.evidence,
                "lifecycle_stage": stage,
                "explanation": exp["explanation"],
                "suggested_ask": exp["suggested_ask"],
                "recommendation": exp["explanation"],
                "explanation_source": exp["source"],
            }
        )

    deduped_flags = dedupe_findings(raw_flags)

    return PipelineResult(
        jurisdiction=jurisdiction,
        domain=domain,
        flags=deduped_flags,
        missing_clauses=missing_clauses,
        checklist_count=len(checklist),
        ok_clauses_count=ok_clauses_count,
        total_clauses_count=len(classified),
        assessed_clauses=assessed_clauses,
    )
