import { useEffect, useState } from "react"
import { STAGES } from "../data/realOptions"
import ReportChatDrawer from "./ReportChatDrawer"

function Flag({ flag }) {
  const badgeLabel =
    flag.severity === "missing" ? "missing" : flag.severity === "high" ? "high risk" : "medium risk"
  const explanation = flag.explanation || flag.recommendation || flag.body
  const explanationHeading =
    flag.explanationSource === "gemini" ? "AI explanation (Gemini)" : "Analysis & suggested ask"
  const evidenceList = Array.isArray(flag.evidence) && flag.evidence.length > 0
    ? flag.evidence
    : flag.citationLabel
      ? [{ node_id: flag.citationNodeId || flag.citationLabel, title: flag.citationLabel, text: flag.citationText }]
      : []

  return (
    <div className={`flag ${flag.severity}`}>
      <div className="flag-top">
        <div>
          <div className="flag-title">{flag.title}</div>
        </div>
        <span className={`flag-badge ${flag.severity}`}>{badgeLabel}</span>
      </div>

      <div className="flag-body">{flag.body}</div>

      {explanation && (
        <div className="flag-recommendation">
          <div className="flag-recommendation-label">{explanationHeading}</div>
          <div className="flag-recommendation-text">{explanation}</div>
        </div>
      )}

      <div className="flag-meta">
        <span>Clause type: {flag.clauseType}</span>
        {flag.disadvantages && <span>Disadvantages: {flag.disadvantages}</span>}
        {typeof flag.confidence === "number" && (
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            Confidence {Math.round(flag.confidence * 100)}%
            <span className="confidence-bar">
              <span style={{ width: `${flag.confidence * 100}%` }} />
            </span>
          </span>
        )}
      </div>

      {evidenceList.length > 0 ? (
        <details className="citation">
          <summary>View retrieved statute passage — {flag.citationLabel || evidenceList[0].node_id}</summary>
          {evidenceList.map((ev, idx) => (
            <div className="citation-text" key={ev.node_id || idx}>
              <div style={{ fontFamily: "var(--mono)", fontSize: 11, fontStyle: "normal", marginBottom: 4 }}>
                {ev.node_id} {ev.act ? `· ${ev.act}` : ""} {ev.section ? `· s.${ev.section}` : ""}{" "}
                {ev.extent ? `· ${ev.extent}` : ""}
              </div>
              <div>{ev.text}</div>
            </div>
          ))}
        </details>
      ) : (
        <div style={{ marginTop: 8, fontSize: 12, color: "var(--ink-soft)" }}>
          No statutory grounding found in the current corpus.
        </div>
      )}
    </div>
  )
}

export default function ResultView({ report, footer }) {
  const [chatOpen, setChatOpen] = useState(false)
  const [groupBy, setGroupBy] = useState("Category")
  const [selectedSeverities, setSelectedSeverities] = useState([])
  const findings = Array.isArray(report.findings) ? report.findings : []
  const missingClauses = report.missingClauses || []
  const { summary } = report

  const visibleFindings = selectedSeverities.length
    ? findings.filter((item) => selectedSeverities.includes(item.severity))
    : findings

  const grouped = visibleFindings.reduce((acc, item) => {
    const key = groupBy === "Severity" ? item.severity : groupBy === "Stage" ? item.stage : item.category || "Statutory Conflict"
    if (!acc[key]) acc[key] = []
    acc[key].push(item)
    return acc
  }, {})

  const toggleSeverity = (severity) => {
    setSelectedSeverities((current) => current.includes(severity)
      ? current.filter((item) => item !== severity)
      : [...current, severity])
  }

  return (
    <div>
      <div className="report-masthead">
        <div>
          <div className="report-kicker">DOCKET · FORMAL RISK REPORT</div>
          <h2>{report.documentName || `Contract risk report — ${report.domain}`}</h2>
          <div className="result-meta">
            {report.reportId || "Unpersisted report"} · {report.jurisdiction} · {report.domain} · Statutes as of {report.statutesAsOf || "2026-12-09"}
          </div>
        </div>
        <div className="report-actions">
          <button className="ghost-btn" onClick={() => window.print()}>Print report</button>
          <button className="ghost-btn" onClick={() => setChatOpen(true)}>Ask about this report</button>
        </div>
      </div>

      <section className="executive-summary" aria-labelledby="summary-heading">
        <div>
          <span id="summary-heading" className="report-kicker">EXECUTIVE SUMMARY</span>
          <h3>{summary.high > 0 ? "High-risk review required" : summary.medium > 0 ? "Medium-risk review recommended" : "No high or medium risk surfaced"}</h3>
        </div>
        <p>{summary.high > 0 ? "Prioritize the high-severity findings and unresolved missing clauses before signing." : "Review the listed findings and missing clauses, but no high-severity finding surfaced in this run."}</p>
      </section>

      <div className="summary-strip">
        <div className="summary-cell risk-high"><div className="num">{summary.high}</div><div className="lbl">High-risk findings</div></div>
        <div className="summary-cell risk-med"><div className="num">{summary.medium}</div><div className="lbl">Medium-risk findings</div></div>
        <div className="summary-cell"><div className="num">{summary.missing}</div><div className="lbl">Missing clauses</div></div>
        <div className="summary-cell risk-ok"><div className="num">{summary.ok}</div><div className="lbl">Clauses, no flag</div></div>
      </div>

      <div className="finding-controls">
        <label>Group by
          <select value={groupBy} onChange={(e) => setGroupBy(e.target.value)}>
            <option>Category</option><option>Severity</option><option>Stage</option>
          </select>
        </label>
        {["high", "medium"].map((severity) => (
          <button
            key={severity}
            className={`filter-chip ${selectedSeverities.includes(severity) ? "active" : ""}`}
            onClick={() => toggleSeverity(severity)}
          >
            {severity} ({findings.filter((item) => item.severity === severity).length})
          </button>
        ))}
      </div>

      <section id="findings">
        {Object.entries(grouped).sort(([a], [b]) => {
          if (groupBy === "Severity") return a === "high" ? -1 : b === "high" ? 1 : 0
          return a.localeCompare(b)
        }).map(([group, items]) => (
          <details className="finding-group" key={group} open={groupBy !== "Severity" || group === "high"}>
            <summary>{group} <span>({items.length})</span></summary>
            {items.map((finding) => (
              <article className={`flag ${finding.severity}`} key={finding.id}>
                <div className="flag-top">
                  <div><div className="report-kicker">{finding.id} · {finding.ruleType || "Ambiguity"}</div><div className="flag-title">{finding.title}</div></div>
                  <span className={`flag-badge ${finding.severity}`}>{finding.severity === "medium" ? "medium risk" : `${finding.severity} risk`}</span>
                </div>
                <div className="flag-body">{finding.explanation}</div>
                {finding.clauseQuote && <blockquote className="clause-quote">“{finding.clauseQuote}”</blockquote>}
                <details className="finding-why">
                  <summary>Why · Evidence · Suggested ask</summary>
                  <p><strong>Party affected:</strong> {finding.partyAffected || finding.disadvantages || "Both parties"}</p>
                  <p><strong>Confidence:</strong> {finding.confidenceBand || "Medium"} — {finding.confidenceReason || "Rule context should be checked."}</p>
                  <p><strong>Suggested ask:</strong> {finding.suggestedAsk || finding.recommendation || "Ask for counsel to review this wording."}</p>
                  {finding.evidence?.length ? finding.evidence.map((ev, idx) => (
                    <div className="citation-text" key={ev.node_id || idx}>
                      <div className="citation-header">{ev.node_id} · {ev.act || ev.act_short} · s.{ev.section} · {ev.extent}</div>
                      <div>{ev.text}</div>
                    </div>
                  )) : <p>No statutory grounding found in the current corpus.</p>}
                </details>
              </article>
            ))}
          </details>
        ))}
      </section>

      {missingClauses.length > 0 && (
        <section id="missing-clause-checklist" className="missing-table-section">
          <h3>Missing clauses ({missingClauses.length})</h3>
          <table className="missing-table">
            <thead><tr><th>Clause</th><th>Status</th><th>Why it matters</th></tr></thead>
            <tbody>{missingClauses.map((item) => (
              <tr key={item.id}><td>{item.clauseType}</td><td>Missing</td><td>{item.explanation}</td></tr>
            ))}</tbody>
          </table>
        </section>
      )}

      <div className="report-disclaimer">This report is a screening aid, not legal advice. A qualified lawyer should review it before signing or negotiating.</div>
      {footer}
      <ReportChatDrawer report={report} open={chatOpen} onClose={() => setChatOpen(false)} />
    </div>
  )
}
