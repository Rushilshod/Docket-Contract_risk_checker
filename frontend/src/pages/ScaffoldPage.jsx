import { Link } from "react-router-dom"
import PageIntro from "../components/PageIntro"
import TypingHeadline from "../components/TypingHeadline"

const COPY = {
  dashboard: {
    eyebrow: "WORKSPACE",
    title: "Your work at a glance",
    purpose: "Reports you have run, deadlines and consultation requests",
    steps: [
      "Reports you have run appear here.",
      "Open deadlines are listed by urgency.",
      "Risk by category shows where contracts are weakest.",
      "Consult requests show their status.",
    ],
  },
  how: {
    eyebrow: "METHODOLOGY",
    title: "How Docket works",
    purpose: "Method, evidence boundaries and known limitations",
    steps: [
      "The five pipeline stages process the contract.",
      "Retrieval and the statute graph ground findings.",
      "A glossary defines key risk terms.",
      "Docket does not provide case law or legal advice.",
    ],
  },
  profile: {
    eyebrow: "LOCAL DEMO",
    title: "Account and privacy",
    purpose: "The profile is stored only in this browser",
    steps: [
      "Edit your details and defaults.",
      "Set consent and retention preferences.",
      "Review your activity.",
      "Delete your data at any time.",
    ],
  },
}

export default function ScaffoldPage({ page }) {
  const copy = COPY[page]

  if (page === "home") {
    return (
      <>
        <PageIntro
          eyebrow="CONTRACT REVIEW"
          title={<TypingHeadline prefix="Know the risk before you" phrases={["sign the NDA.", "renew the service contract.", "pay the deposit.", "send the draft."]} />}
          purpose="Docket reads a contract, checks it against indexed statutes and prepares a plain-English risk report."
          steps={[
            "Choose Check or Draft.",
            "Pick a jurisdiction and contract type.",
            "Docket reads the contract and matches clauses against statutes.",
            "You get a plain-English report you can act on.",
          ]}
        />
        <div className="action-grid">
          <Link className="action-card" to="/check"><span>01</span><strong>Check a contract</strong><small>Upload and analyse</small></Link>
          <Link className="action-card" to="/draft"><span>02</span><strong>Draft a contract</strong><small>Guided drafting</small></Link>
        </div>
      </>
    )
  }

  return (
    <>
      <PageIntro {...copy} />
      {page === "dashboard" && (
        <div className="empty-state"><h2>No reports yet</h2><p>Run a contract check to create local report activity.</p><Link className="primary-btn" to="/check">Open Check</Link></div>
      )}
      {page === "profile" && (
        <section className="content-card"><h2>Local-only demo profile</h2><p>Account details and preferences remain in this browser. No authentication or remote profile sync is active.</p><button className="ghost-btn" type="button" onClick={() => localStorage.clear()}>Delete my local data</button></section>
      )}
      {page === "how" && (
        <section className="content-card"><h2>Pipeline</h2><ol className="plain-list"><li>Ingest</li><li>Classify</li><li>Check against checklist</li><li>Retrieve statutes</li><li>Explain</li></ol></section>
      )}
    </>
  )
}
