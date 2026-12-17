import { Navigate, Route, Routes } from "react-router-dom"
import { useTranslation } from "react-i18next"
import AppShell from "./components/AppShell"
import CheckTab from "./components/CheckTab"
import DraftTab from "./components/DraftTab"
import PageIntro from "./components/PageIntro"
import LawyersPage, { LawyerDetailPage } from "./pages/LawyersPage"
import HomePage from "./pages/HomePage"
import DashboardPage from "./pages/DashboardPage"
import HowItWorksPage from "./pages/HowItWorksPage"
import GraphPage from "./pages/Graph"
import ProfilePage from "./pages/ProfilePage"

function ReportRoute() {
  const { t } = useTranslation()
  return (
    <>
      <PageIntro
        eyebrow={t("report.eyebrow")}
        title={t("report.title")}
        purpose={t("report.notCovered")}
        steps={[
          t("report.executive"),
          t("report.groupBy"),
          t("report.why"),
          t("report.ask"),
        ]}
      />
      <div className="empty-state">
        <h2>{t("report.title")}</h2>
        <p>{t("report.notCovered")}</p>
        <a className="primary-btn" href="/check">{t("home.check")}</a>
      </div>
    </>
  )
}

export default function App() {
  const { t } = useTranslation()
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<HomePage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="check" element={<><PageIntro eyebrow={t("check.eyebrow")} title={t("check.title")} purpose={t("check.purpose")} steps={[t("check.jurisdiction"), t("check.uploadText"), t("check.running"), t("report.title")]} /><CheckTab /></>} />
        <Route path="report/:id" element={<ReportRoute />} />
        <Route path="draft" element={<><PageIntro eyebrow={t("draft.eyebrow")} title={t("draft.title")} purpose={t("draft.purpose")} steps={[t("draft.purpose"), t("draft.assembled"), t("draft.generate"), t("draft.disclaimer")]} /><DraftTab /></>} />
        <Route path="lawyers" element={<><PageIntro eyebrow={t("lawyers.eyebrow")} title={t("lawyers.title")} purpose={t("lawyers.purpose")} steps={[t("lawyers.search"), t("lawyers.recommended"), t("lawyers.request"), t("lawyers.requested")]} /><LawyersPage /></>} />
        <Route path="lawyers/:id" element={<LawyerDetailPage />} />
        <Route path="graph" element={<GraphPage />} />
        <Route path="how-it-works" element={<HowItWorksPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
