import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, FileCheck2, Scale, ShieldCheck, TableProperties } from "lucide-react"
import PageIntro from "../components/PageIntro"
import TypingHeadline from "../components/TypingHeadline"

function IllustrativeFinding() {
  const [reduceMotion, setReduceMotion] = useState(false)

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return undefined
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const update = () => setReduceMotion(media.matches)
    update()
    media.addEventListener?.("change", update)
    return () => media.removeEventListener?.("change", update)
  }, [])

  const finalText = [
    "F-01 — Restrictive post-termination term",
    "Severity: High",
    "Statute: uk:CRA:62",
  ]

  return (
    <aside className="terminal-card" aria-label="Illustrative finding">
      <div className="terminal-head">
        <span>Illustrative example</span>
        <span>Sample</span>
      </div>
      <div className="terminal-lines">
        {reduceMotion ? finalText.map((line) => <div key={line}>{line}</div>) : finalText.map((line, index) => (
          <TypingLine key={line} text={line} delay={index * 900} />
        ))}
      </div>
    </aside>
  )
}

function TypingLine({ text, delay }) {
  return (
    <div className="terminal-line">
      <span className="terminal-caret">›</span>
      <TypingHeadline phrases={[text]} prefix="" />
    </div>
  )
}

export default function HomePage() {
  return (
    <>
      <section className="home-hero">
        <div>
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
          <div className="hero-actions">
            <Link className="primary-btn" to="/check">Check a contract <ArrowRight size={16} /></Link>
            <Link className="ghost-btn" to="/draft">Draft a contract</Link>
          </div>
        </div>
        <IllustrativeFinding />
      </section>

      <section className="process-strip" aria-labelledby="process-heading">
        <h2 id="process-heading">How it works</h2>
        <ol>
          {[
            ["01", "Select", "Choose jurisdiction and contract type."],
            ["02", "Provide", "Upload a file or answer guided questions."],
            ["03", "Review", "Inspect findings and statute evidence."],
            ["04", "Act", "Negotiate, consult or export a draft."],
          ].map(([number, title, text]) => (
            <li key={number}><span>{number}</span><strong>{title}</strong><p>{text}</p></li>
          ))}
        </ol>
      </section>

      <section className="feature-section" aria-labelledby="features-heading">
        <div className="section-heading"><p>WHAT YOU GET</p><h2 id="features-heading">A review built for action</h2></div>
        <div className="feature-grid">
          {[
            [FileCheck2, "Grounded findings", "Each finding identifies the clause, severity and underlying rule."],
            [Scale, "Jurisdiction control", "Statutes remain isolated to the selected jurisdiction."],
            [TableProperties, "Formal reporting", "Priorities, missing clauses, dates and evidence are presented clearly."],
            [ShieldCheck, "Lawyer-ready draft", "Draft downloads require acknowledgement and lawyer review."],
          ].map(([Icon, title, text]) => (
            <article key={title}><Icon size={22} aria-hidden="true" /><h3>{title}</h3><p>{text}</p></article>
          ))}
        </div>
      </section>

      <section className="stats-row" aria-label="Docket corpus statistics">
        <div><strong>2,558</strong><span>Indexed statute provisions across India and UK</span></div>
        <div><strong>5</strong><span>Supported jurisdiction and contract combinations</span></div>
        <div><strong>1</strong><span>Jurisdiction-isolation guard enforced by tests</span></div>
      </section>

      <section className="closing-cta">
        <div><p>START A REVIEW</p><h2>Begin with the contract in front of you.</h2></div>
        <Link className="primary-btn" to="/check">Open Check <ArrowRight size={16} /></Link>
      </section>
    </>
  )
}
