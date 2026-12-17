import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { listLawyers } from "../api/client"

export default function LawyersTab() {
  const { t } = useTranslation()
  const [jurisdiction, setJurisdiction] = useState("")
  const [practiceArea, setPracticeArea] = useState("")
  const [lawyers, setLawyers] = useState([])
  const [error, setError] = useState("")

  useEffect(() => {
    listLawyers(jurisdiction, practiceArea)
      .then((data) => setLawyers(data.lawyers || []))
      .catch(() => setError(t("lawyers.loadError")))
  }, [jurisdiction, practiceArea, t])

  return (
    <div>
      <div className="result-header"><h2>{t("lawyers.directory")}</h2></div>
      <p className="field-label">{t("lawyers.endorsement")}</p>
      <div className="field-row"><select value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)}><option value="">{t("lawyers.allJurisdictions")}</option><option value="india">{t("profile.india")}</option><option value="uk">{t("profile.unitedKingdom")}</option><option value="us">{t("profile.unitedStates")}</option></select><input value={practiceArea} onChange={(e) => setPracticeArea(e.target.value)} placeholder={t("lawyers.practiceArea")} /></div>
      {error && <div className="unsupported-box" role="alert">{error}</div>}
      {lawyers.length === 0 ? <p>{t("lawyers.noLawyers")}</p> : lawyers.map((l) => (
        <article className="flag" key={l.id}><div className="flag-top"><div><div className="flag-title">{l.name}</div><div className="flag-body">{l.firm || t("common.independent")} · {l.city || t("common.locationNotListed")}</div></div><span className="flag-badge medium">{l.verified_status || t("lawyers.unverified")}</span></div><p>{l.bio || t("lawyers.noDescription")}</p>{l.verified_at && <small>{t("lawyers.verified")}: {l.verified_at}</small>}</article>
      ))}
    </div>
  )
}
