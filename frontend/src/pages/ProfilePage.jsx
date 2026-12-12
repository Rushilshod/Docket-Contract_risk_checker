import { useState } from "react"
import PageIntro from "../components/PageIntro"
import { deleteLocalData, readLocal, writeLocal } from "../data/localStore"

const TABS = ["Account", "Preferences", "Privacy and consent", "Activity"]

export default function ProfilePage() {
  const [tab, setTab] = useState("Account")
  const [profile, setProfile] = useState(() => readLocal("docket.profile", { name: "", email: "", role: "" }))
  const [preferences, setPreferences] = useState(() => readLocal("docket.preferences", { jurisdiction: "India", contractType: "NDA / Service Agreement", language: "English" }))
  const [privacy, setPrivacy] = useState(() => readLocal("docket.privacy", { retention: "30 days", shareScope: "summary", consent: true }))
  const [message, setMessage] = useState("")

  const reports = readLocal("docket.reports", [])
  const drafts = readLocal("docket.drafts", [])
  const consultRequests = readLocal("docket.consultRequests", [])

  function saveProfile(event) {
    event.preventDefault()
    setMessage(writeLocal("docket.profile", profile) ? "Profile preferences saved locally." : "Local storage is unavailable.")
  }

  function savePreferences(event) {
    event.preventDefault()
    setMessage(writeLocal("docket.preferences", preferences) ? "Preferences saved locally." : "Local storage is unavailable.")
  }

  function savePrivacy(event) {
    event.preventDefault()
    setMessage(writeLocal("docket.privacy", privacy) ? "Privacy and consent settings saved locally." : "Local storage is unavailable.")
  }

  function deleteData() {
    const deleted = deleteLocalData()
    setMessage(deleted ? "All Docket local demo data has been deleted." : "Local storage could not be cleared.")
    setProfile({ name: "", email: "", role: "" })
    setPreferences({ jurisdiction: "India", contractType: "NDA / Service Agreement", language: "English" })
    setPrivacy({ retention: "30 days", shareScope: "summary", consent: true })
  }

  return (
    <>
      <PageIntro
        eyebrow="LOCAL DEMO"
        title="Account and privacy"
        purpose="The profile is stored only in this browser unless real authentication is enabled"
        steps={["Edit your details and defaults.", "Set consent and retention preferences.", "Review your activity.", "Delete your data at any time."]}
      />

      <section className="profile-layout">
        <aside className="profile-tabs" aria-label="Profile sections">
          {TABS.map((item) => <button key={item} type="button" className={tab === item ? "active" : ""} onClick={() => { setTab(item); setMessage("") }}>{item}</button>)}
        </aside>

        <div className="profile-panel">
          {tab === "Account" && <form onSubmit={saveProfile} className="profile-form"><h2>Account details</h2><label>Name<input value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} /></label><label>Email<input type="email" value={profile.email} onChange={(event) => setProfile({ ...profile, email: event.target.value })} /></label><label>Role<input value={profile.role} onChange={(event) => setProfile({ ...profile, role: event.target.value })} placeholder="In-house counsel, founder, tenant" /></label><button className="primary-btn" type="submit">Save locally</button></form>}

          {tab === "Preferences" && <form onSubmit={savePreferences} className="profile-form"><h2>Defaults</h2><label>Default jurisdiction<select value={preferences.jurisdiction} onChange={(event) => setPreferences({ ...preferences, jurisdiction: event.target.value })}><option>India</option><option>United Kingdom</option><option>United States</option></select></label><label>Default contract type<select value={preferences.contractType} onChange={(event) => setPreferences({ ...preferences, contractType: event.target.value })}><option>NDA / Service Agreement</option><option>Rental / Tenancy Agreement</option></select></label><label>Language<select value={preferences.language} onChange={(event) => setPreferences({ ...preferences, language: event.target.value })}><option>English</option></select></label><button className="primary-btn" type="submit">Save preferences</button></form>}

          {tab === "Privacy and consent" && <form onSubmit={savePrivacy} className="profile-form"><h2>Privacy and consent</h2><p className="privacy-note">This profile is a local-only demo. No contract text is sent to this profile service. Docket's live backend may still receive uploaded contract text for analysis.</p><label>Retention period<select value={privacy.retention} onChange={(event) => setPrivacy({ ...privacy, retention: event.target.value })}><option>7 days</option><option>30 days</option><option>90 days</option><option>Until I delete it</option></select></label><label>Default share scope<select value={privacy.shareScope} onChange={(event) => setPrivacy({ ...privacy, shareScope: event.target.value })}><option value="none">None</option><option value="summary">Summary</option><option value="full">Full report</option></select></label><label className="checkbox-field"><input type="checkbox" checked={privacy.consent} onChange={(event) => setPrivacy({ ...privacy, consent: event.target.checked })} /> I consent to local storage of my demo profile and activity.</label><button className="primary-btn" type="submit">Save privacy settings</button><div className="delete-data"><h3>Delete my data</h3><p>This clears Docket data stored in local browser storage.</p><button className="danger-btn" type="button" onClick={deleteData}>Delete all my data</button></div></form>}

          {tab === "Activity" && <section><h2>Activity</h2><div className="activity-grid"><article><span>Reports</span><strong>{reports.length}</strong></article><article><span>Drafts</span><strong>{drafts.length}</strong></article><article><span>Consult requests</span><strong>{consultRequests.length}</strong></article></div>{reports.length === 0 && drafts.length === 0 && consultRequests.length === 0 ? <p className="muted">No local activity has been recorded.</p> : null}</section>}

          {message && <p className="save-message" role="status">{message}</p>}
        </div>
      </section>
    </>
  )
}
