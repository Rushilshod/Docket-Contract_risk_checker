import { useEffect, useState } from "react"
import { listLawyers } from "../api/client"

export default function LawyersTab() {
  const [jurisdiction, setJurisdiction] = useState("")
  const [practiceArea, setPracticeArea] = useState("")
  const [lawyers, setLawyers] = useState([])
  const [error, setError] = useState("")

  useEffect(() => {
    listLawyers(jurisdiction, practiceArea)
      .then((data) => setLawyers(data.lawyers || []))
      .catch((e) => setError(e.message || "Unable to load lawyers"))
  }, [jurisdiction, practiceArea])

  return (
    <div>
      <div className="result-header"><h2>Lawyer directory</h2></div>
      <p className="field-label">Docket does not endorse lawyers; verify credentials yourself.</p>
      <div className="field-row">
        <select value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)}>
          <option value="">All jurisdictions</option><option value="india">India</option><option value="uk">United Kingdom</option><option value="us">United States</option>
        </select>
        <input value={practiceArea} onChange={(e) => setPracticeArea(e.target.value)} placeholder="Practice area" />
      </div>
      {error && <div className="unsupported-box">{error}</div>}
      {lawyers.length === 0 ? <p>No verified or active lawyers are currently listed.</p> : lawyers.map((l) => (
        <article className="flag" key={l.id}>
          <div className="flag-top"><div><div className="flag-title">{l.name}</div><div className="flag-body">{l.firm || "Independent"} · {l.city || "Location not listed"}</div></div>
          <span className="flag-badge medium">{l.verified_status || "unverified"}</span></div>
          <p>{l.bio || "No profile description."}</p>
          {l.verified_at && <small>Verified: {l.verified_at}</small>}
        </article>
      ))}
    </div>
  )
}
