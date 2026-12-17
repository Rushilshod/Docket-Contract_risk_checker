import { useTranslation } from "react-i18next"

export default function PageIntro({ eyebrow = "DOCKET", title, purpose, steps = [] }) {
  const { t } = useTranslation()
  return (
    <header className="page-intro">
      {eyebrow && <p className="page-eyebrow">{eyebrow}</p>}
      <div className="page-intro-heading">
        <h1>{title}</h1>
        {purpose && <p>{purpose}</p>}
      </div>
      {steps.length > 0 && (
        <details className="how-it-works-disclosure">
          <summary>{t("pageIntro.how")}</summary>
          <ol>
            {steps.map((step, index) => (
              <li key={index}>
                <span className="step-number">{String(index + 1).padStart(2, "0")}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </header>
  )
}
