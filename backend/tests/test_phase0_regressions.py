import pytest

from app.api.routes_draft import DraftRequest, draft_contract, interview_schema
from app.api.report_serializer import serialize_report
from app.drafting.clause_bank import assemble_draft
from app.graph.build_static_graph import load_statute_text
from app.pipeline import dedupe_findings, run_pipeline
from app.scoring.missing_clause_checker import load_checklist
from app.scoring.risk_scorer import RiskFlag, _split_sentences, generate_plain_english_explanation


def test_phase0_a_draft_reflects_every_interview_answer_nda(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "REPLACE_ME")
    monkeypatch.setenv("GOOGLE_API_KEY", "REPLACE_ME")

    schema = interview_schema("india", "nda_service")
    answers = {
        "party_a": "Apex Technologies Pvt Ltd",
        "party_b": "Kiran Rao Consulting",
        "term_months": "24",
        "auto_renew": "Yes",
        "scope": "custom ERP integration",
    }
    assert set(answers.keys()) == {f["id"] for f in schema["fields"]}

    resp = draft_contract(DraftRequest(jurisdiction="india", domain="nda_service", answers=answers))
    draft = resp["draftText"]

    assert "Apex Technologies Pvt Ltd" in draft
    assert "Kiran Rao Consulting" in draft
    assert "24 months" in draft
    assert "Auto-renewal is Yes" in draft
    assert "custom ERP integration" in draft

    # Legacy camelCase autoRenew='Yes' must also never contradict into 'No'.
    legacy_draft = assemble_draft("india", "nda_service", {"autoRenew": "Yes", "term": "18", "scope": "cloud migration"})
    assert "Auto-renewal is Yes" in legacy_draft
    assert "18 months" in legacy_draft


def test_phase0_a_draft_reflects_every_interview_answer_rental():
    answers = {
        "landlord": "Meera Sharma",
        "tenant": "Rohan Verma",
        "term_months": "11",
        "deposit_amount": "INR 90,000",
        "renewal_notice_days": "45",
    }
    draft = assemble_draft("india", "rental_tenancy", answers)
    for expected in answers.values():
        assert expected in draft


def test_phase0_b_no_doubled_words_in_scope_template():
    draft = assemble_draft(
        "india",
        "nda_service",
        {"scope": "to clean dishes.", "auto_renew": "No"},
    )
    assert "to to " not in draft.lower()
    assert "relate to clean dishes." in draft


def test_phase0_c_real_corpus_citations_and_no_sample_text(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "REPLACE_ME")
    monkeypatch.setenv("GOOGLE_API_KEY", "REPLACE_ME")

    india_ids = {e["node_id"] for e in load_statute_text("india")}
    uk_ids = {e["node_id"] for e in load_statute_text("uk")}

    res_in = run_pipeline(
        "The receiving party shall keep all confidential information and trade secrets strictly confidential forever.\n\n"
        "The service provider shall not compete or restrain exercise of trade.\n\n"
        "Governing law is India.",
        "india",
        "nda_service",
    )
    for flag in res_in.flags:
        for ev in flag["evidence"]:
            assert ev["node_id"] in india_ids
            assert ev["node_id"] not in uk_ids
            assert "sample text" not in ev["text"].lower()
            assert "confidentiality obligations confidential information must not be disclosed" not in ev["text"].lower()

    res_uk = run_pipeline(
        "The supplier excludes all liability whatsoever under any circumstances.\n\n"
        "This agreement is governed by the laws of England and Wales.",
        "uk",
        "nda_service",
    )
    for flag in res_uk.flags:
        for ev in flag["evidence"]:
            assert ev["node_id"] in uk_ids
            assert ev["node_id"] not in india_ids
            assert "sample text" not in ev["text"].lower()

    # US has no statute corpus yet: must not crash and must return empty evidence ("no statutory grounding found").
    res_us = run_pipeline(
        "Confidential information shall remain strictly secret forever. Governing law is State of Delaware.",
        "us",
        "nda_service",
    )
    assert res_us.flags
    assert all(flag["evidence"] == [] for flag in res_us.flags)
    assert any("no statutory grounding found" in flag["explanation"].lower() for flag in res_us.flags)


def test_phase0_d_missing_count_never_exceeds_checklist(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "REPLACE_ME")
    monkeypatch.setenv("GOOGLE_API_KEY", "REPLACE_ME")

    many_sentences = "\n\n".join(
        [f"Clause {i}. General operational obligation number {i} applies to the delivery schedule." for i in range(250)]
    )
    result = run_pipeline(many_sentences, "india", "nda_service")
    checklist = load_checklist("india", "nda_service")

    assert len(result.missing_clauses) <= len(checklist)
    assert len(result.missing_clauses) == len(set(result.missing_clauses))


def test_phase0_e_dedupe_by_clause_index_and_rule_id(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "REPLACE_ME")
    monkeypatch.setenv("GOOGLE_API_KEY", "REPLACE_ME")

    deduped = dedupe_findings(
        [
            {
                "clause_index": 2,
                "rule_id": "CONF_BROAD_OBLIGATION",
                "title": "Broad confidentiality",
                "clause_quote": "Keep confidential information secret.",
                "evidence": [{"node_id": "india:ACA:42A", "text": "A"}],
            },
            {
                "clause_index": 2,
                "rule_id": "CONF_BROAD_OBLIGATION",
                "title": "Broad confidentiality",
                "clause_quote": "Keep confidential information secret.",
                "evidence": [{"node_id": "india:ICA:27", "text": "B"}],
            },
        ]
    )
    assert len(deduped) == 1
    assert [e["node_id"] for e in deduped[0]["evidence"]] == ["india:ACA:42A", "india:ICA:27"]

    # Repeated identical clauses in a contract do not emit duplicate cards.
    repeated_contract = (
        "CONFIDENTIALITY. The receiving party shall keep confidential information secret.\n\n"
        "CONFIDENTIALITY. The receiving party shall keep confidential information secret.\n\n"
        "GOVERNING LAW. This agreement is governed by the laws of India.\n\n"
        "GOVERNING LAW. This agreement is governed by the laws of India."
    )
    res = run_pipeline(repeated_contract, "india", "nda_service")
    assert len([f for f in res.flags if f["rule_id"] == "CONF_BROAD_OBLIGATION"]) == 1


def test_phase0_f_summary_counts_consistent_and_no_missing_low_concern(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "REPLACE_ME")
    monkeypatch.setenv("GOOGLE_API_KEY", "REPLACE_ME")

    contract = (
        "CONFIDENTIALITY. Receiving party shall keep all secrets strictly confidential.\n\n"
        "INDEMNITY. Provider shall indemnify client for any and all losses.\n\n"
        "GOVERNING LAW. Governed by the laws of India."
    )
    res = run_pipeline(contract, "india", "nda_service")
    report = serialize_report(res, "india", "nda_service")

    assert all(f["severity"] != "missing" for f in report["findings"])
    assert all("low concern" not in f["explanation"].lower() for f in report["findings"])
    assert report["summary"]["high"] == sum(1 for f in report["findings"] if f["severity"] == "high")
    assert report["summary"]["medium"] == sum(1 for f in report["findings"] if f["severity"] == "medium")
    assert report["summary"]["missing"] == len(report["missingClauses"])
    assert report["summary"]["ok"] == res.ok_clauses_count
    assert report["summary"]["ok"] >= 1


def test_phase0_g_explanation_guard_rejects_bad_citations_and_falls_back(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "fake_key_for_mock")
    monkeypatch.setattr(
        "app.scoring.risk_scorer.generate_text",
        lambda *args, **kwargs: "This is flagged as high risk under uk:CRA:62 Consumer Rights Act.",
    )
    flag = RiskFlag(
        clause_index=0,
        rule_id="CONF_BROAD_OBLIGATION",
        clause_type="Confidentiality",
        severity="high",
        title="Broad confidentiality obligation",
        body="Confidentiality clause omits exceptions.",
        confidence=0.8,
        risk_allocation_standard="reliance",
        disadvantaged_party="receiving party",
        citation={"node_id": "india:ACA:42A", "act_short": "ACA", "text": "Confidentiality of arbitration proceedings."},
        evidence=[{"node_id": "india:ACA:42A", "act_short": "ACA", "text": "Confidentiality of arbitration proceedings."}],
        clause_quote="Keep everything confidential forever.",
    )
    exp = generate_plain_english_explanation(flag, flag.evidence, jurisdiction="india")
    assert exp["source"] == "deterministic"
    assert "uk:CRA:62" not in exp["explanation"]
    assert "india:ACA:42A" in exp["explanation"]
    assert len(_split_sentences(exp["explanation"])) == 2
