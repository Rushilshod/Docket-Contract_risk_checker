import PageIntro from "../components/PageIntro"

export default function HowItWorksPage() {
  return (
    <>
      <PageIntro
        eyebrow="METHODOLOGY"
        title="How Docket works"
        purpose="Method, evidence boundaries and known limitations"
        steps={["The five pipeline stages process the contract.", "Retrieval and the statute graph ground findings.", "A glossary defines key risk terms.", "Docket does not provide case law or legal advice."]}
      />

      <section className="method-section" aria-labelledby="stages-heading">
        <div className="section-heading"><p>PIPELINE</p><h2 id="stages-heading">Five stages</h2></div>
        <ol className="stage-grid">
          {[
            ["01", "Ingest", "Segment the uploaded document into reviewable clauses."],
            ["02", "Classify", "Identify jurisdiction, deal type and lifecycle stage."],
            ["03", "Check", "Compare clauses against a jurisdiction-specific checklist."],
            ["04", "Retrieve", "Search statute passages and approved graph relationships."],
            ["05", "Explain", "Assemble severity, rationale and a grounded suggested ask."],
          ].map(([number, title, text]) => <li key={number}><span>{number}</span><strong>{title}</strong><p>{text}</p></li>)}
        </ol>
      </section>

      <section className="method-columns">
        <article className="content-card"><p className="card-eyebrow">RETRIEVAL</p><h2>Jurisdiction-bound evidence</h2><p>Docket treats India and UK corpus data as separate scopes. Retrieval prioritises approved statutory links, then jurisdiction-scoped similarity results.</p><p className="uk-caveat">UK evidence may include superseded wording. It remains labelled for review until extraction moves to legislation.gov.uk XML.</p></article>
        <article className="content-card"><p className="card-eyebrow">LIMITATIONS</p><h2>What Docket does not do</h2><ul><li>No case-law advice or litigation prediction</li><li>No current-law guarantee</li><li>No professional legal opinion</li><li>No automatic conclusion that a clause is enforceable</li></ul></article>
      </section>

      <section className="glossary-section" aria-labelledby="glossary-heading">
        <div className="section-heading"><p>GLOSSARY</p><h2 id="glossary-heading">Review terminology</h2></div>
        <div className="glossary-grid">
          <dl><dt>Control</dt><dd>Who can require, limit or stop a relevant action.</dd></dl>
          <dl><dt>Foreseeability</dt><dd>Whether the consequence can reasonably be anticipated from the wording.</dd></dl>
          <dl><dt>Reliance</dt><dd>Whether a party reasonably acts or declines action based on a clause.</dd></dl>
          <dl><dt>Signing</dt><dd>Risk associated with entering the agreement.</dd></dl>
          <dl><dt>Performance</dt><dd>Risk arising while the parties carry out their obligations.</dd></dl>
          <dl><dt>Termination</dt><dd>Risk during renewal, cancellation or end of the agreement.</dd></dl>
        </div>
      </section>

      <section className="faq-section" aria-labelledby="faq-heading">
        <div className="section-heading"><p>FAQ</p><h2 id="faq-heading">Common questions</h2></div>
        <details><summary>Does Docket replace a lawyer?</summary><p>No. It is a contract-screening aid and every report and draft should be reviewed by a qualified lawyer.</p></details>
        <details><summary>Can findings cite a different jurisdiction?</summary><p>No. The retrieval and report layers are scoped to the selected jurisdiction.</p></details>
        <details><summary>Why are there no 3D diagrams here yet?</summary><p>This phase delivers the methodology and local pages first. Interactive scenes are scheduled for the later Three.js phase.</p></details>
      </section>
    </>
  )
}
