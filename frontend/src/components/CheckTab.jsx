import { useState } from "react"
import { useTranslation } from "react-i18next"
import { JURISDICTIONS, DOMAINS, isSupported } from "../data/realOptions"
import { runCheck } from "../api/client"
import PipelineStatus from "./PipelineStatus"
import ResultView from "./ResultView"

export default function CheckTab() {
  const { t } = useTranslation()
  const [jurisdiction, setJurisdiction] = useState("India")
  const [domain, setDomain] = useState("NDA / Service Agreement")
  const [fileName, setFileName] = useState(null)
  const [selectedFile, setSelectedFile] = useState(null)
  const [status, setStatus] = useState("idle") // idle | running | done
  const [step, setStep] = useState(0)
  const [report, setReport] = useState(null)
  const [errorMessage, setErrorMessage] = useState("")

  const supported = isSupported(jurisdiction, domain)

  async function handleRun() {
    if (!selectedFile) {
      setStatus("idle")
      setErrorMessage(t("check.fileRequired"))
      return
    }

    setErrorMessage("")
    setStatus("running")
    setReport(null)

    try {
      const r = await runCheck({ jurisdiction, domain, file: selectedFile, onStep: setStep })
      setReport(r)
      setStatus("done")
    } catch (error) {
      setStatus("idle")
      setStep(0)
      setErrorMessage(error?.message === "UNSUPPORTED_COMBINATION" ? t("check.unsupported") : t("check.error"))
    }
  }

  function handleFile(e) {
    const f = e.target.files?.[0]
    if (f) {
      setFileName(f.name)
      setSelectedFile(f)
    }
  }

  return (
    <div>
      <div className="field-row">
        <div>
          <label className="field-label">{t("check.jurisdiction")}</label>
          <select value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)}>
            {JURISDICTIONS.map((j) => <option key={j}>{j}</option>)}
          </select>
        </div>
        <div>
          <label className="field-label">{t("check.contractType")}</label>
          <select value={domain} onChange={(e) => setDomain(e.target.value)}>
            {DOMAINS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>
      </div>

      {!supported ? (
        <div className="unsupported-box">
          {domain} {t("check.unsupportedDetail")} {jurisdiction}. {t("check.unsupportedInstruction")}
        </div>
      ) : (
        <>
          <div className="upload-zone">
            <p><strong>{t("check.upload")}</strong> — PDF / DOCX.</p>
            <input type="file" accept=".pdf,.docx" onChange={handleFile} style={{ marginTop: 10 }} aria-label={t("check.upload")} />
            {fileName && <div className="file-chip">📄 {fileName}</div>}
          </div>
          <button className="primary-btn" onClick={handleRun} disabled={status === "running"}>
            {status === "running" ? t("check.running") : t("check.run")}
          </button>
          {errorMessage && <div className="unsupported-box" role="alert">{errorMessage}</div>}
          {status === "running" && <PipelineStatus activeStep={step} />}
        </>
      )}

      {status === "done" && report && (
        <div style={{ marginTop: 32 }}>
          <ResultView report={report} footer={<div className="lawyer-banner"><div><strong>{t("check.legal")}</strong><p>{t("check.lawyerReview")}</p></div></div>} />
        </div>
      )}
    </div>
  )
}
