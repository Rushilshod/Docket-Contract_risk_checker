import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { Link } from "react-router-dom"
import { ArrowRight, FileCheck2, Scale, ShieldCheck, TableProperties } from "lucide-react"
import PageIntro from "../components/PageIntro"
import TypingHeadline from "../components/TypingHeadline"

function IllustrativeFinding() {
  const [reduceMotion, setReduceMotion] = useState(false)
  const { t, i18n } = useTranslation()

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
    `${t("home.severity")}: ${t("report.high")}`,
    `${t("home.statute")}: uk:CRA:62`,
  ]

  return (
    <aside className="terminal-card" aria-label={t("nav.illustrative")}>
      <div className="terminal-head"><span>{t("home.illustrativeExample")}</span><span>{t("common.sample")}</span></div>
      <div className="terminal-lines">{finalText.map((line) => <div key={line}>{line}</div>)}</div>
    </aside>
  )
}

export default function HomePage() {
  const { t } = useTranslation()
  const phrases = t("home.phrases", { returnObjects: true })

  return (
    <>
      <section className="home-hero">
        <div>
          <PageIntro
            eyebrow={t("home.eyebrow")}
            title={<TypingHeadline prefix={t("home.headlinePrefix")} phrases={Array.isArray(phrases) ? phrases : []} />}
            purpose={t("home.purpose")}
            steps={[t("home.selectText"), t("home.provideText"), t("home.reviewText"), t("home.actText")]}
          />
          <div className="hero-actions">
            <Link className="primary-btn" to="/check">{t("home.check")}</Link>
            <Link className="ghost-btn" to="/draft">{t("home.draft")}</Link>
          </div>
        </div>
        <IllustrativeFinding />
      </section>

      <section className="process-strip" aria-labelledby="process-heading">
        <h2 id="process-heading">{t("home.howTitle")}</h2>
        <ol>
          {[
            ["01", t("home.select"), t("home.selectText")],
            ["02", t("home.provide"), t("home.provideText")],
            ["03", t("home.review"), t("home.reviewText")],
            ["04", t("home.act"), t("home.actText")],
          ].map(([number, title, text]) => (
            <li key={number}><span>{number}</span><strong>{title}</strong><p>{text}</p></li>
          ))}
        </ol>
      </section>

      <section className="feature-section" aria-labelledby="features-heading">
        <div className="section-heading"><p>{t("home.get")}</p><h2 id="features-heading">{t("home.getTitle")}</h2></div>
        <div className="feature-grid">
          {[
            [FileCheck2, t("home.grounded"), t("home.groundedText")],
            [Scale, t("home.jurisdiction"), t("home.jurisdictionText")],
            [TableProperties, t("home.formal"), t("home.formalText")],
            [ShieldCheck, t("home.lawyerDraft"), t("home.lawyerDraftText")],
          ].map(([Icon, title, text]) => (
            <article key={title}><Icon size={22} aria-hidden="true" /><h3>{title}</h3><p>{text}</p></article>
          ))}
        </div>
      </section>

      <section className="stats-row" aria-label={t("home.statsAria")}>
        <div><strong>2,558</strong><span>{t("home.indexed")}</span></div>
        <div><strong>5</strong><span>{t("home.combinations")}</span></div>
        <div><strong>1</strong><span>{t("home.isolation")}</span></div>
      </section>

      <section className="closing-cta">
        <div><p>{t("home.start")}</p><h2>{t("home.startText")}</h2></div>
        <Link className="primary-btn" to="/check">{t("home.check")}</Link>
      </section>
    </>
  )
}
