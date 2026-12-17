import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { JURISDICTIONS, DOMAINS, INTERVIEW_FIELDS, isSupported } from "../data/realOptions"
import { exportDraft, fetchInterviewSchema, runDraft } from "../api/client"
import PipelineStatus from "./PipelineStatus"
import ResultView from "./ResultView"

export default function DraftTab() {
  const { t } = useTranslation()
  const [jurisdiction, setJurisdiction] = useState("India")
  const [domain, setDomain] = useState("NDA / Service Agreement")
  const [fields, setFields] = useState(INTERVIEW_FIELDS["NDA / Service Agreement"] || [])
  const [answers, setAnswers] = useState({})
  const [status, setStatus] = useState("idle")
  const [step, setStep] = useState(0)
  const [result, setResult] = useState(null)
  const [errorMessage, setErrorMessage] = useState("")
  const [acknowledged, setAcknowledged] = useState(false)
  const [exportFormat, setExportFormat] = useState("docx")

  const supported = isSupported(jurisdiction, domain)

  useEffect(() => {
    let active = true
    if (!supported) { setFields([]); return }
    setFields(INTERVIEW_FIELDS[domain] || [])
    fetchInterviewSchema(jurisdiction, domain).then((schema) => {
      if (active && Array.isArray(schema?.fields)) setFields(schema.fields)
    }).catch(() => {})
    return () => { active = false }
  }, [jurisdiction, domain, supported])

  function setAnswer(id, value) { setAnswers((a) => ({ ...a, [id]: value })) }

  async function handleGenerate() {
    setErrorMessage(""); setStatus("running"); setResult(null)
    try {
      const r = await runDraft({ jurisdiction, domain, answers, onStep: setStep })
      setResult(r); setStatus("done")
    } catch (error) {
      setStatus("idle"); setStep(0)
      setErrorMessage(error?.message === "UNSUPPORTED_COMBINATION" ? t("draft.unsupported") : t("draft.generationFailed"))
    }
  }

  async function handleExport() {
    if (!acknowledged || !result) return
    try {
      const draftId = result.report.reportId || "DRAFT-LOCAL"
      const { blob } = await exportDraft(draftId, exportFormat, result.draftText, true)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = `${draftId}.${exportFormat}`
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (error) { setErrorMessage(t("draft.exportFailed")) }
  }

  const highFlagCount = result?.report?.summary?.high ?? 0

  return (
    <div>
      <div className="field-row">
        <div><label className="field-label">{t("draft.eyebrow") === "DRAFT" ? t("check.jurisdiction") : t("check.jurisdiction")}</label><select value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)}>{JURISDICTIONS.map((j) => <option key={j}>{j}</option>)}</select></div>
        <div><label className="field-label">{t("check.contractType")}</label><select value={domain} onChange={(e) => setDomain(e.target.value)}>{DOMAINS.map((d) => <option key={d}>{d}</option>)}</select></div>
      </div>

      {!supported ? <div className="unsupported-box" role="alert">{domain} — {t("draft.unsupported")}</div> : (
        <>
          <div className="field-row" style={{ gridTemplateColumns: "1fr 1fr" }}>
            {fields.map((f) => (
              <div key={f.id}><label className="field-label">{f.label}</label>{f.type === "select" ? (
                <select value={answers[f.id] || ""} onChange={(e) => setAnswer(f.id, e.target.value)}><option value="" disabled>{t("draft.choose")}</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select>
              ) : <input type="text" value={answers[f.id] || ""} onChange={(e) => setAnswer(f.id, e.target.value)} />}</div>
            ))}
          </div>
          <button className="primary-btn" onClick={handleGenerate} disabled={status === "running"}>{status === "running" ? t("draft.generating") : t("draft.generate")}</button>
          {errorMessage && <div className="unsupported-box" role="alert">{errorMessage}</div>}
          {status === "running" && <PipelineStatus activeStep={step} />}
        </>
      )}

      {status === "done" && result && (
        <div style={{ marginTop: 32 }}>
          <div style={{ marginBottom: 28 }}><label className="field-label">{t("draft.assembled")}</label><textarea readOnly rows={8} value={result.draftText} /></div>
          <ResultView report={result.report} footer={<div className="lawyer-banner"><div><strong>{t("draft.disclaimer")}</strong><p>{highFlagCount > 0 ? t("draft.highFlags", { count: highFlagCount }) : t("draft.noHighFlags")}</p></div><div className="export-controls"><select value={exportFormat} onChange={(e) => setExportFormat(e.target.value)} aria-label={t("draft.exportFormat")}><option value="docx">DOCX</option><option value="pdf">PDF</option></select><label><input type="checkbox" checked={acknowledged} onChange={(e) => setAcknowledged(e.target.checked)} /> {t("draft.acknowledge")}</label><button className="ghost-btn" onClick={handleExport} disabled={!acknowledged}>{t("draft.download")} ({exportFormat.toUpperCase()})</button></div></div>} />
        </div>
      )}
    </div>
  )
}
