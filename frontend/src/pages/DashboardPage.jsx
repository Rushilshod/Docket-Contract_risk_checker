import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { CalendarClock, FileText, Scale, Send } from "lucide-react"
import PageIntro from "../components/PageIntro"
import { readLocal, writeLocal } from "../data/localStore"
import { createSampleData } from "../data/sampleData"
import { daysRemaining } from "../utils/reportUtils"

export default function DashboardPage() {
  const [reports, setReports] = useState(() => readLocal("docket.reports", []))
  const [deadlines, setDeadlines] = useState(() => readLocal("docket.deadlines", []))
  const [consultRequests, setConsultRequests] = useState(() => readLocal("docket.consultRequests", []))

  const profile = readLocal("docket.profile", {})
  const greetingName = profile.name ? `, ${profile.name}` : ""

  const counts = useMemo(() => {
    const findings = reports.flatMap((report) => report.findings || [])
    return {
      reports: reports.length,
      high: findings.filter((finding) => finding.severity === "high").length,
      deadlines: deadlines.filter((deadline) => daysRemaining(deadline.dueDate) >= 0).length,
      consults: consultRequests.length,
    }
  }, [reports, deadlines, consultRequests])

  const categories = useMemo(() => {
    const totals = {}
    reports.forEach((report) => (report.findings || []).forEach((finding) => {
      const category = finding.category || "Other"
      totals[category] = (totals[category] || 0) + 1
    }))
    return Object.entries(totals).sort((a, b) => b[1] - a[1])
  }, [reports])

  const maxCategoryCount = categories.reduce((max, [, count]) => Math.max(max, count), 1)

  function loadSampleData() {
    const sample = createSampleData()
    setReports(sample.reports)
    setDeadlines(sample.deadlines)
    setConsultRequests(sample.consultRequests)
    writeLocal("docket.reports", sample.reports)
    writeLocal("docket.deadlines", sample.deadlines)
    writeLocal("docket.consultRequests", sample.consultRequests)
  }

  return (
    <>
      <PageIntro
        eyebrow="WORKSPACE"
        title={`Good day${greetingName}`}
        purpose="Reports you have run, deadlines and consultation requests"
        steps={["Reports you have run appear here.", "Open deadlines are listed by urgency.", "Risk by category shows where your contracts are weakest.", "Consult requests show their status."]}
      />

      {reports.length === 0 ? (
        <div className="dashboard-empty">
          <div><span className="empty-icon"><FileText size={24} /></span><h2>No reports yet</h2><p>Run a contract check or load clearly labelled sample data for the two supported demo combinations.</p></div>
          <div className="empty-actions"><Link className="primary-btn" to="/check">Run a check</Link><button className="ghost-btn" type="button" onClick={loadSampleData}>Load sample data</button></div>
        </div>
      ) : (
        <>
          <section className="stat-grid" aria-label="Workspace summary">
            <article><FileText size={18} /><span>Reports</span><strong>{counts.reports}</strong></article>
            <article><Scale size={18} /><span>High-risk findings</span><strong>{counts.high}</strong></article>
            <article><CalendarClock size={18} /><span>Open deadlines</span><strong>{counts.deadlines}</strong></article>
            <article><Send size={18} /><span>Consult requests</span><strong>{counts.consults}</strong></article>
          </section>

          <section className="dashboard-grid">
            <article className="dashboard-card">
              <div className="card-heading"><p>RECENT REPORTS</p><Link to="/check">Run new</Link></div>
              <div className="responsive-table"><table><thead><tr><th>Report</th><th>Jurisdiction</th><th>Contract</th><th>Status</th></tr></thead><tbody>
                {reports.map((report) => (
                  <tr key={report.id}><td><Link to={`/report/${report.id}`}>{report.title}</Link></td><td>{report.jurisdiction === "uk" ? "United Kingdom" : "India"}</td><td>{report.domain === "rental_tenancy" ? "Rental / Tenancy" : "NDA / Service"}</td><td><span className="sample-label">Sample</span></td></tr>
                ))}
              </tbody></table></div>
            </article>

            <article className="dashboard-card">
              <div className="card-heading"><p>DEADLINES</p><span>Urgency</span></div>
              {deadlines.length === 0 ? <p className="muted">No deadlines recorded.</p> : <ul className="deadline-list">
                {[...deadlines].sort((a, b) => daysRemaining(a.dueDate) - daysRemaining(b.dueDate)).map((deadline) => {
                  const days = daysRemaining(deadline.dueDate)
                  return <li key={deadline.id}><div><strong>{deadline.title}</strong><span>{deadline.category} · {deadline.dueDate}</span></div><span className={days <= 30 ? "urgency urgent" : "urgency"}>{days >= 0 ? `${days} days` : "Past due"}</span></li>
                })}
              </ul>}
            </article>

            <article className="dashboard-card">
              <div className="card-heading"><p>RISK BY CATEGORY</p><span>{categories.length} categories</span></div>
              {categories.length === 0 ? <p className="muted">No finding categories available.</p> : <div className="risk-bars">
                {categories.map(([category, count]) => <div key={category}><div className="bar-label"><span>{category}</span><strong>{count}</strong></div><div className="bar-track"><span style={{ width: Math.min(100, (count / maxCategoryCount) * 100) + "%" }} /></div></div>)}
              </div>}
            </article>

            <article className="dashboard-card">
              <div className="card-heading"><p>CONSULT REQUESTS</p><span>Status</span></div>
              {consultRequests.length === 0 ? <p className="muted">No consult requests recorded.</p> : <ul className="consult-list">
                {consultRequests.map((request) => <li key={request.id}><div><strong>{request.lawyer}</strong><span>{request.jurisdiction === "uk" ? "United Kingdom" : "India"}</span></div><span className="status-tag">Requested</span></li>)}
              </ul>}
            </article>
          </section>
        </>
      )}
    </>
  )
}
