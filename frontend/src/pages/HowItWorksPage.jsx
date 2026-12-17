import { useTranslation } from "react-i18next"
import PageIntro from "../components/PageIntro"

export default function HowItWorksPage() {
  const { t } = useTranslation()
  const steps = t("how.steps").split("||")
  const stageTitles = ["Ingest","Classify","Check","Retrieve","Explain"]
  const stageKannada = ["ಸಂಗ್ರಹ","ವರ್ಗೀಕರಣ","ಪರಿಶೀಲನೆ","ಪತ್ತೆ","ವಿವರಣೆ"]
  const limitations = t("how.limitationsList", { returnObjects: true })
  return (
    <>
      <PageIntro
        eyebrow={t("how.eyebrow")}
        title={t("how.title")}
        purpose={t("how.purpose")}
        steps={steps}
      />

      <section className="method-section" aria-labelledby="stages-heading">
        <div className="section-heading"><p>{t("how.pipeline")}</p><h2 id="stages-heading">{t("how.fiveStages")}</h2></div>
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
        <article className="content-card"><p className="card-eyebrow">{t("how.retrieval")}</p><h2>{t("how.retrievalTitle")}</h2><p>{t("how.retrievalText")}</p><p className="uk-caveat">{t("how.ukCaveat")}</p></article>
        <article className="content-card"><p className="card-eyebrow">{t("how.limitations")}</p><h2>{t("how.limitationsTitle")}</h2><ul>{(Array.isArray(limitations) ? limitations : []).map((item) => <li key={item}>{item}</li>)}</ul></article>
      </section>

      <section className="glossary-section" aria-labelledby="glossary-heading">
        <div className="section-heading"><p>{t("how.glossary")}</p><h2 id="glossary-heading">{t("how.glossaryTitle")}</h2></div>
      </section>

      <section className="faq-section" aria-labelledby="faq-heading">
        <div className="section-heading"><p>{t("how.faq")}</p><h2 id="faq-heading">{t("how.faqTitle")}</h2></div>
        <details><summary>{t("how.q1")}</summary><p>{t("how.a1")}</p></details>
        <details><summary>{t("how.q2")}</summary><p>{t("how.a2")}</p></details>
        <details><summary>{t("how.q3")}</summary><p>{t("how.a3")}</p></details>
      </section>
    </>
  )
}
