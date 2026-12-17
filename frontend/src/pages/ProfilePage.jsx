import { useState } from "react"
import { useTranslation } from "react-i18next"
import PageIntro from "../components/PageIntro"
import { deleteLocalData, readLocal, writeLocal } from "../data/localStore"
import { changeLanguage } from "../i18n"

export default function ProfilePage() {
  const { t } = useTranslation()
  const TABS = [["Account","profile.account"],["Preferences","profile.preferences"],["Privacy","profile.privacy"],["Activity","profile.activity"]]
  const [tab,setTab]=useState("Account")
  const [profile,setProfile]=useState(()=>readLocal("docket.profile",{name:"",email:"",role:""}))
  const [preferences,setPreferences]=useState(()=>readLocal("docket.preferences",{jurisdiction:"India",contractType:"NDA / Service Agreement",language:"English"}))
  const [privacy,setPrivacy]=useState(()=>readLocal("docket.privacy",{retention:"30 days",shareScope:"summary",consent:true}))
  const [message,setMessage]=useState("")
  const [consultRequests,setConsultRequests]=useState(()=>readLocal("docket.consultRequests",[]))
  const reports=readLocal("docket.reports",[]); const drafts=readLocal("docket.drafts",[])
  function cancelConsultRequest(id){const next=consultRequests.filter((item)=>item.id!==id);setConsultRequests(next);writeLocal("docket.consultRequests",next)}
  function saveProfile(e){e.preventDefault();setMessage(writeLocal("docket.profile",profile)?t("profile.profileSaved"):t("profile.storageUnavailable"))}
  function savePreferences(e){e.preventDefault();setMessage(writeLocal("docket.preferences",preferences)?t("profile.saveMessage"):t("profile.storageUnavailable"))}
  function savePrivacy(e){e.preventDefault();setMessage(writeLocal("docket.privacy",privacy)?t("profile.privacySaved"):t("profile.storageUnavailable"))}
  function deleteData(){const deleted=deleteLocalData();setMessage(deleted?t("profile.deleted"):t("profile.clearFailed"));setProfile({name:"",email:"",role:""});setPreferences({jurisdiction:"India",contractType:"NDA / Service Agreement",language:"English"});setPrivacy({retention:"30 days",shareScope:"summary",consent:true})}
  return (
    <>
      <PageIntro eyebrow={t("profile.eyebrow")} title={t("profile.title")} purpose={t("profile.purpose")} steps={[t("profile.account"),t("profile.preferences"),t("profile.privacy"),t("profile.activity")]} />
      <section className="profile-layout"><aside className="profile-tabs" aria-label={t("profile.title")}>{TABS.map(([label,key])=><button key={label} type="button" className={tab===label?"active":""} onClick={()=>{setTab(label);setMessage("")}}>{t(key)}</button>)}</aside><div className="profile-panel">
        {tab=== "Account"&&<form onSubmit={saveProfile} className="profile-form"><h2>{t("profile.accountDetails")}</h2><label>{t("profile.name")}<input value={profile.name} onChange={(e)=>setProfile({...profile,name:e.target.value})}/></label><label>{t("profile.email")}<input type="email" value={profile.email} onChange={(e)=>setProfile({...profile,email:e.target.value})}/></label><label>{t("profile.role")}<input value={profile.role} onChange={(e)=>setProfile({...profile,role:e.target.value})} placeholder={t("profile.rolePlaceholder")}/></label><button className="primary-btn" type="submit">{t("common.saveLocally")}</button></form>}
        {tab=== "Preferences"&&<form onSubmit={savePreferences} className="profile-form"><h2>{t("profile.defaults")}</h2><label>{t("profile.defaultJurisdiction")}<select value={preferences.jurisdiction} onChange={(e)=>setPreferences({...preferences,jurisdiction:e.target.value})}><option>{t("profile.india")}</option><option>{t("profile.unitedKingdom")}</option><option>{t("profile.unitedStates")}</option></select></label><label>{t("profile.defaultContract")}<select value={preferences.contractType} onChange={(e)=>setPreferences({...preferences,contractType:e.target.value})}><option>{t("profile.nda")}</option><option>{t("profile.rental")}</option></select></label><label>{t("nav.language")}<select value={preferences.languageCode||(document.documentElement.lang=== "kn"?"kn":"en")} onChange={(e)=>{const code=e.target.value;setPreferences({...preferences,language:code=== "kn"?t("nav.kannada"):t("nav.english"),languageCode:code});changeLanguage(code)}}><option value="en">{t("nav.english")}</option><option value="kn">ಕನ್ನಡ</option></select></label><button className="primary-btn" type="submit">{t("profile.preferences")}</button></form>}
        {tab=== "Privacy"&&<form onSubmit={savePrivacy} className="profile-form"><h2>{t("profile.privacy")}</h2><p className="privacy-note">{t("profile.localOnly")}</p><label>{t("profile.retention")}<select value={privacy.retention} onChange={(e)=>setPrivacy({...privacy,retention:e.target.value})}><option>{t("profile.days7")}</option><option>{t("profile.days30")}</option><option>{t("profile.days90")}</option><option>{t("profile.untilDelete")}</option></select></label><label>{t("profile.shareScope")}<select value={privacy.shareScope} onChange={(e)=>setPrivacy({...privacy,shareScope:e.target.value})}><option value="none">{t("common.none")}</option><option value="summary">{t("common.summary")}</option><option value="full">{t("common.fullReport")}</option></select></label><label className="checkbox-field"><input type="checkbox" checked={privacy.consent} onChange={(e)=>setPrivacy({...privacy,consent:e.target.checked})}/> {t("profile.consent")}</label><button className="primary-btn" type="submit">{t("profile.privacy")}</button><div className="delete-data"><h3>{t("profile.deleteHeading")}</h3><p>{t("profile.deleteText")}</p><button className="danger-btn" type="button" onClick={deleteData}>{t("profile.delete")}</button></div></form>}
        {tab=== "Activity"&&<section><h2>{t("profile.activity")}</h2><div className="activity-grid"><article><span>{t("dashboard.reports")}</span><strong>{reports.length}</strong></article><article><span>{t("draft.eyebrow")}</span><strong>{drafts.length}</strong></article><article><span>{t("dashboard.consultRequests")}</span><strong>{consultRequests.length}</strong></article></div>{consultRequests.length>0&&<ul className="consult-list">{consultRequests.map((req)=><li key={req.id}><div><strong>{req.lawyer}</strong><span>{req.date} · {req.mode} · {req.language}</span></div><div><span className="status-tag">{t("dashboard.requested")}</span> <button className="ghost-btn" type="button" onClick={()=>cancelConsultRequest(req.id)}>{t("lawyers.cancelRequest")}</button></div></li>)}</ul>}{reports.length===0&&drafts.length===0&&consultRequests.length===0?<p className="muted">{t("profile.noActivity")}</p>:null}</section>}
        {message&&<p className="save-message" role="status">{message}</p>}
      </div></section>
    </>
  )
}
