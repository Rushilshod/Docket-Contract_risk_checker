import { useMemo, useState } from "react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import { useTranslation } from "react-i18next"
import { LAWYERS_SAMPLE } from "../data/lawyers.sample"
import { readLocal, writeLocal } from "../data/localStore"
import { createIcs, filterAndSortLawyers, generateSlots, getNextSlot, getReportRecommendations } from "../utils/lawyerUtils"

function fictionalRibbon(t) {
  return <span className="fictional-ribbon">{t("common.fictional")}</span>
}

function DownloadIcs({ lawyer, slot, mode, language, shareScope, reference, t }) {
  function download() {
    const blob = new Blob([createIcs(lawyer, slot, mode, language, shareScope, reference)], { type: "text/calendar;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = `${reference}.ics`
    anchor.click()
    URL.revokeObjectURL(url)
  }
  return <button className="ghost-btn" type="button" onClick={download}>{t("lawyers.downloadIcs")}</button>
}

export default function LawyersPage() {
  const { t, i18n } = useTranslation()
  const [searchParams] = useSearchParams()
  const reportId = searchParams.get("report")
  const reports = readLocal("docket.reports", [])
  const deadlines = readLocal("docket.deadlines", [])
  const report = reports.find((item) => item.id === reportId)
  const deadline = deadlines.find((item) => item.reportId === reportId)
  const reasons = getReportRecommendations(report, deadline)
  const [filters, setFilters] = useState({ query:"", jurisdiction:"", practiceArea:"", language:"", mode:"", city:"" })
  const lawyers = useMemo(() => filterAndSortLawyers(LAWYERS_SAMPLE, filters, i18n.resolvedLanguage), [filters, i18n.resolvedLanguage])

  const areas = ["Contracts","Tenancy","NDAs","Consumer"]
  const languages = ["Kannada","English","Hindi","Tamil","Telugu","Konkani","Malayalam","Marathi","French","Igbo","Welsh"]
  const cities = [...new Set(LAWYERS_SAMPLE.map((lawyer) => lawyer.city))]

  function clearFilters() { setFilters({ query:"", jurisdiction:"", practiceArea:"", language:"", mode:"", city:"" }) }

  return (
    <div className="lawyer-directory">
      {reportId && <aside className="recommendation-banner"><strong>{t("lawyers.recommended")}</strong>{reasons.length ? <ul>{reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul> : <p>{t("lawyers.noRecommendationReasons")}</p>}</aside>}
      <div className="lawyer-tools">
        <label><span>{t("common.search")}</span><input value={filters.query} onChange={(e) => setFilters({...filters,query:e.target.value})} placeholder={t("lawyers.search")}/></label>
        <label><span>{t("lawyers.jurisdiction")}</span><select value={filters.jurisdiction} onChange={(e) => setFilters({...filters,jurisdiction:e.target.value})}><option value="">{t("lawyers.allJurisdictions")}</option><option value="india">India</option><option value="uk">United Kingdom</option></select></label>
        <label><span>{t("lawyers.practiceArea")}</span><select value={filters.practiceArea} onChange={(e) => setFilters({...filters,practiceArea:e.target.value})}><option value="">{t("common.none")}</option>{areas.map((area)=><option key={area}>{area}</option>)}</select></label>
        <label><span>{t("lawyers.language")}</span><select value={filters.language} onChange={(e) => setFilters({...filters,language:e.target.value})}><option value="">{t("common.none")}</option>{languages.map((language)=><option key={language}>{language}</option>)}</select></label>
        <label><span>{t("lawyers.consultMode")}</span><select value={filters.mode} onChange={(e) => setFilters({...filters,mode:e.target.value})}><option value="">{t("common.none")}</option><option value="video">Video</option><option value="phone">Phone</option><option value="in person">In person</option></select></label>
        <label><span>{t("lawyers.city")}</span><select value={filters.city} onChange={(e) => setFilters({...filters,city:e.target.value})}><option value="">{t("common.none")}</option>{cities.map((city)=><option key={city}>{city}</option>)}</select></label>
      </div>
      <div className="lawyer-results-heading"><strong>{lawyers.length} {t("lawyers.results")}</strong><span>{t("lawyers.sortedSoonest")}</span></div>
      {lawyers.length === 0 ? <div className="empty-state"><h2>{t("lawyers.noLawyers")}</h2><button className="ghost-btn" type="button" onClick={clearFilters}>{t("common.clearFilters")}</button></div> : <div className="lawyer-card-grid">{lawyers.map((lawyer) => {
        const slot = getNextSlot(lawyer.id)
        return <Link className="lawyer-card" to={`/lawyers/${lawyer.id}${reportId ? `?report=${encodeURIComponent(reportId)}` : ""}`} key={lawyer.id}>
          {fictionalRibbon(t)}
          <div className="lawyer-card-main"><span className="lawyer-avatar" aria-hidden="true">{lawyer.initials}</span><div><h2>{lawyer.name}</h2><p>{lawyer.headline}</p></div></div>
          <div className="lawyer-meta"><span>{lawyer.city}</span><span className="jurisdiction-chip">{lawyer.jurisdiction === "india" ? "India" : "United Kingdom"}</span></div>
          <div className="chip-row">{lawyer.practiceAreas.map((area)=><span className="chip" key={area}>{area}</span>)}</div>
          <div className="chip-row language-chips">{lawyer.languages.map((language)=><span className="chip" key={language.name}>{language.name}</span>)}</div>
          <p className="lawyer-experience">{lawyer.experienceSummary}</p>
          <div className="mode-row">{lawyer.modes.map((mode)=><span key={mode}>{mode}</span>)}</div>
          <p className="next-slot">{t("lawyers.nextAvailable")}: {slot.dateLabel} · {lawyer.timezoneLabel}</p>
        </Link>
      })}</div>}
    </div>
  )
}

export function LawyerDetailPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const reportId = searchParams.get("report")
  const { t, i18n } = useTranslation()
  const lawyer = LAWYERS_SAMPLE.find((item) => item.id === id)
  const [tab, setTab] = useState("overview")
  const [bookingOpen, setBookingOpen] = useState(false)
  const contacts = readLocal("docket.contacts", [])
  const isContact = contacts.some((item) => item.id === lawyer?.id)

  function addContact() {
    if (!lawyer) return
    const next = isContact ? contacts : [...contacts, { id:lawyer.id, name:lawyer.name, jurisdiction:lawyer.jurisdiction }]
    writeLocal("docket.contacts", next)
  }

  if (!lawyer) return <div className="empty-state"><h2>{t("lawyers.notFound")}</h2><Link className="ghost-btn" to="/lawyers">{t("lawyers.back")}</Link></div>

  return (
    <div className="lawyer-detail">
      <Link className="back-link" to={`/lawyers${reportId ? `?report=${encodeURIComponent(reportId)}` : ""}`}>← {t("lawyers.back")}</Link>
      {fictionalRibbon(t)}
      <header className="lawyer-detail-header"><span className="lawyer-avatar large">{lawyer.initials}</span><div><h1>{lawyer.name}</h1><p>{lawyer.headline}</p><div className="lawyer-meta"><span>{lawyer.city}</span><span className="jurisdiction-chip">{lawyer.jurisdiction === "india" ? "India" : "United Kingdom"}</span></div></div></header>
      <div className="lawyer-detail-actions"><button className="primary-btn" type="button" onClick={() => setBookingOpen(true)}>{t("lawyers.request")}</button><button className="ghost-btn" type="button" onClick={addContact} disabled={isContact}>{isContact ? t("lawyers.contactAdded") : t("lawyers.addContact")}</button></div>
      <p className="lawyer-disclaimer">{t("lawyers.endorsement")}</p>
      <div className="lawyer-tabs" role="tablist"><button className={tab=== "overview"?"active":""} type="button" onClick={() => setTab("overview")}>{t("lawyers.overview")}</button><button className={tab=== "experience"?"active":""} type="button" onClick={() => setTab("experience")}>{t("lawyers.experience")}</button><button className={tab=== "languages"?"active":""} type="button" onClick={() => setTab("languages")}>{t("lawyers.languages")}</button><button className={tab=== "availability"?"active":""} type="button" onClick={() => setTab("availability")}>{t("lawyers.availability")}</button></div>
      {tab === "overview" && <section className="lawyer-panel"><h2>{t("lawyers.overview")}</h2><p>{lawyer.bio}</p><h3>{t("lawyers.practiceAreas")}</h3><div className="chip-row">{lawyer.practiceAreas.map((area)=><span className="chip" key={area}>{area}</span>)}</div><h3>{t("lawyers.jurisdictions")}</h3><p>{lawyer.jurisdiction === "india" ? "India" : "United Kingdom"}</p><h3>{t("lawyers.experience")}</h3><p>{lawyer.experienceSummary}</p></section>}
      {tab === "experience" && <section className="lawyer-panel"><h2>{t("lawyers.experience")}</h2><ol className="experience-timeline">{lawyer.timeline.map((item)=><li key={`${item.role}-${item.start}`}><strong>{item.role}</strong><span>{item.start} — {item.end}</span></li>)}</ol></section>}
      {tab === "languages" && <section className="lawyer-panel"><h2>{t("lawyers.languages")}</h2><div className="language-list">{lawyer.languages.map((language)=><div key={language.name} className={i18n.resolvedLanguage=== "kn" && language.name=== "Kannada" ? "language-match" : ""}><strong>{language.name}</strong><span>{language.proficiency}</span>{i18n.resolvedLanguage=== "kn" && language.name=== "Kannada" && <small>{t("lawyers.interfaceMatch")}</small>}</div>)}</div></section>}
      {tab === "availability" && <section className="lawyer-panel"><h2>{t("lawyers.availability")}</h2><p>{t("lawyers.slotTimezone")}: {lawyer.timezoneLabel}</p><button className="primary-btn" type="button" onClick={() => setBookingOpen(true)}>{t("lawyers.request")}</button></section>}
      {bookingOpen && <BookingModal lawyer={lawyer} reportId={reportId} onClose={() => setBookingOpen(false)} />}
    </div>
  )
}

function BookingModal({ lawyer, reportId, onClose }) {
  const { t } = useTranslation()
  const today = new Date()
  const slots = generateSlots(lawyer.id, today)
  const uniqueDates = [...new Set(slots.map((slot) => slot.dateLabel))]
  const [date,setDate] = useState(uniqueDates[0])
  const [slotId,setSlotId] = useState("")
  const [mode,setMode] = useState(lawyer.modes[0])
  const [language,setLanguage] = useState(lawyer.languages[0].name)
  const [message,setMessage] = useState("")
  const [shareScope,setShareScope] = useState("none")
  const [consent,setConsent] = useState(false)
  const [reference,setReference] = useState("")
  const selectedSlot = slots.find((slot) => slot.id === slotId)
  const canSubmit = Boolean(slotId && (shareScope === "none" || consent))

  function submit() {
    if (!canSubmit) return
    const ref = `DQ-${lawyer.id.slice(-2).toUpperCase()}-${String(stableReference(today, lawyer.id)).padStart(6,"0")}`
    const request = { id:ref, lawyerId:lawyer.id, lawyer:lawyer.name, jurisdiction:lawyer.jurisdiction, status:"requested", reportId:reportId || null, slotId, date, mode, language, message, shareScope, createdAt:new Date().toISOString() }
    const existing = readLocal("docket.consultRequests", [])
    writeLocal("docket.consultRequests", [...existing, request])
    setReference(ref)
  }

  function cancelRequest() {
    if (reference) {
      const existing = readLocal("docket.consultRequests", [])
      writeLocal("docket.consultRequests", existing.filter((item) => item.id !== reference))
    }
    setReference("")
    onClose()
  }

  function stableReference(date, lawyerId) { let value = 0; for (const char of `${date.getFullYear()}-${date.getMonth()+1}-${date.getDate()}-${lawyerId}`) value = ((value * 33) ^ char.charCodeAt(0)) >>> 0; return value % 1000000 }

  return <div className="booking-backdrop" role="presentation"><section className="booking-modal" role="dialog" aria-modal="true" aria-labelledby="booking-title">{reference ? <div className="booking-confirmation"><h2 id="booking-title">{t("lawyers.bookingSuccess")}</h2><p>{t("lawyers.reference")}: <strong>{reference}</strong></p><p>{t("lawyers.requestStatusRequested")}</p><DownloadIcs lawyer={lawyer} slot={selectedSlot} mode={mode} language={language} shareScope={shareScope} reference={reference} t={t}/><button className="ghost-btn" type="button" onClick={cancelRequest}>{t("lawyers.cancelRequest")}</button><button className="primary-btn" type="button" onClick={onClose}>{t("common.close")}</button></div> : <><header className="booking-header"><div><p className="page-eyebrow">{t("lawyers.availability")}</p><h2 id="booking-title">{lawyer.name}</h2></div><button type="button" aria-label={t("common.close")} onClick={onClose}>×</button></header><div className="booking-grid"><label>{t("lawyers.chooseDate")}<select value={date} onChange={(e)=>{setDate(e.target.value);setSlotId("")}}>{uniqueDates.map((item)=><option key={item}>{item}</option>)}</select></label><label>{t("lawyers.chooseSlot")}<select value={slotId} onChange={(e)=>setSlotId(e.target.value)}><option value="">{t("common.choose")}</option>{slots.filter((slot)=>slot.dateLabel===date).map((slot)=><option key={slot.id} value={slot.id}>{new Date(slot.startIso).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</option>)}</select></label><label>{t("lawyers.consultMode")}<select value={mode} onChange={(e)=>setMode(e.target.value)}>{lawyer.modes.map((item)=><option key={item}>{item}</option>)}</select></label><label>{t("lawyers.consultLanguage")}<select value={language} onChange={(e)=>setLanguage(e.target.value)}>{lawyer.languages.map((item)=><option key={item.name}>{item.name}</option>)}</select></label></div><label className="booking-message">{t("lawyers.shortMessage")}<textarea rows={4} value={message} onChange={(e)=>setMessage(e.target.value)} /></label><fieldset className="share-options"><legend>{t("lawyers.whatToShare")}</legend>{[["none","shareNone"],["summary","shareSummary"],["full","shareFull"]].map(([value,key])=><label key={value}><input type="radio" name="shareScope" value={value} checked={shareScope===value} onChange={(e)=>setShareScope(e.target.value)} />{t(`lawyers.${key}`)}</label>)}</fieldset>{shareScope!== "none" && <label className="consent-check"><input type="checkbox" checked={consent} onChange={(e)=>setConsent(e.target.checked)} />{t("lawyers.consent")}</label>}<div className="booking-footer"><span>{t("lawyers.slotTimezone")}: {lawyer.timezoneLabel}</span><button className="primary-btn" type="button" disabled={!canSubmit} onClick={submit}>{t("common.confirm")}</button></div></>}</section></div>
}
