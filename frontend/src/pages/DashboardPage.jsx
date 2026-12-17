import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { useTranslation } from "react-i18next"
import { CalendarClock, FileText, Scale, Send } from "lucide-react"
import PageIntro from "../components/PageIntro"
import { readLocal, writeLocal } from "../data/localStore"
import { createSampleData } from "../data/sampleData"
import { daysRemaining } from "../utils/reportUtils"

export default function DashboardPage() {
  const { t } = useTranslation()
  const [reports, setReports] = useState(() => readLocal("docket.reports", []))
  const [deadlines, setDeadlines] = useState(() => readLocal("docket.deadlines", []))
  const [consultRequests, setConsultRequests] = useState(() => readLocal("docket.consultRequests", []))
  const profile = readLocal("docket.profile", {})
  const greetingName = profile.name ? `, ${profile.name}` : ""
  const counts = useMemo(() => {
    const findings = reports.flatMap((report) => report.findings || [])
    return { reports: reports.length, high: findings.filter((finding) => finding.severity === "high").length, deadlines: deadlines.filter((deadline) => daysRemaining(deadline.dueDate) >= 0).length, consults: consultRequests.length }
  }, [reports, deadlines, consultRequests])
  const categories = useMemo(() => {
    const totals = {}
    reports.forEach((report) => (report.findings || []).forEach((finding) => { const category = finding.category || "Other"; totals[category] = (totals[category] || 0) + 1 }))
    return Object.entries(totals).sort((a,b) => b[1]-a[1])
  }, [reports])
  const maxCategoryCount = categories.reduce((max, [,count]) => Math.max(max,count),1)
  function loadSampleData() { const sample=createSampleData(); setReports(sample.reports); setDeadlines(sample.deadlines); setConsultRequests(sample.consultRequests); writeLocal("docket.reports",sample.reports); writeLocal("docket.deadlines",sample.deadlines); writeLocal("docket.consultRequests",sample.consultRequests) }
  return (
    <>
      <PageIntro eyebrow={t("dashboard.eyebrow")} title={profile.name ? `${t("dashboard.title")} — ${greetingName.replace(/^,\s*/,"")}` : t("dashboard.title")} purpose={t("dashboard.purpose")} steps={[t("dashboard.reports"),t("dashboard.deadlines"),t("dashboard.riskCategory"),t("dashboard.consultRequests")]} />
      {reports.length === 0 ? <div className="dashboard-empty"><div><span className="empty-icon"><FileText size={24}/></span><h2>{t("dashboard.noReports")}</h2><p>{t("dashboard.noReportsText")}</p></div><div className="empty-actions"><Link className="primary-btn" to="/check">{t("dashboard.runCheck")}</Link><button className="ghost-btn" type="button" onClick={loadSampleData}>{t("dashboard.loadSample")}</button></div></div> : (
        <>
          <section className="stat-grid" aria-label={t("dashboard.workspaceSummary")}><article><FileText size={18}/><span>{t("dashboard.reports")}</span><strong>{counts.reports}</strong></article><article><Scale size={18}/><span>{t("dashboard.highRisk")}</span><strong>{counts.high}</strong></article><article><CalendarClock size={18}/><span>{t("dashboard.deadlines")}</span><strong>{counts.deadlines}</strong></article><article><Send size={18}/><span>{t("dashboard.consultRequests")}</span><strong>{counts.consults}</strong></article></section>
          <section className="dashboard-grid">
            <article className="dashboard-card"><div className="card-heading"><p>{t("dashboard.recentReports")}</p><Link to="/check">{t("dashboard.runNew")}</Link></div><div className="responsive-table"><table><thead><tr><th>{t("report.title")}</th><th>{t("dashboard.jurisdiction")}</th><th>{t("dashboard.contract")}</th><th>{t("dashboard.status")}</th></tr></thead><tbody>{reports.map((report) => <tr key={report.id}><td><Link to={`/report/${report.id}`}>{report.title}</Link></td><td>{report.jurisdiction === "uk" ? t("dashboard.unitedKingdom") : t("dashboard.india")}</td><td>{report.domain === "rental_tenancy" ? t("dashboard.rental") : t("dashboard.nda")}</td><td><span className="sample-label">{t("dashboard.sample")}</span></td></tr>)}</tbody></table></div></article>
            <article className="dashboard-card"><div className="card-heading"><p>{t("dashboard.deadlineHeading")}</p><span>{t("dashboard.urgent")}</span></div>{deadlines.length === 0 ? <p className="muted">{t("dashboard.noDeadlines")}</p> : <ul className="deadline-list">{[...deadlines].sort((a,b)=>daysRemaining(a.dueDate)-daysRemaining(b.dueDate)).map((deadline)=>{const days=daysRemaining(deadline.dueDate);return <li key={deadline.id}><div><strong>{deadline.title}</strong><span>{deadline.category} · {deadline.dueDate}</span></div><span className={days<=30?"urgency urgent":"urgency"}>{days>=0?`${days} ${t("dashboard.days")}`:t("dashboard.pastDue")}</span></li>})}</ul>}</article>
            <article className="dashboard-card"><div className="card-heading"><p>{t("dashboard.riskHeading")}</p><span>{categories.length} {t("dashboard.categories")}</span></div>{categories.length===0?<p className="muted">{t("dashboard.noRisk")}</p>:<div className="risk-bars">{categories.map(([category,count])=> <div key={category}><div className="bar-label"><span>{category}</span><strong>{count}</strong></div><div className="bar-track"><span style={{width:Math.min(100,(count/maxCategoryCount)*100)+"%"}}/></div></div>)}</div>}</article>
            <article className="dashboard-card"><div className="card-heading"><p>{t("dashboard.consultHeading")}</p><span>{t("dashboard.status")}</span></div>{consultRequests.length===0?<p className="muted">{t("dashboard.noConsults")}</p>:<ul className="consult-list">{consultRequests.map((request)=><li key={request.id}><div><strong>{request.lawyer}</strong><span>{request.jurisdiction=== "uk"?t("dashboard.unitedKingdom"):t("dashboard.india")}</span></div><span className="status-tag">{t("dashboard.requested")}</span></li>)}</ul>}</article>
          </section>
        </>
      )}
    </>
  )
}
