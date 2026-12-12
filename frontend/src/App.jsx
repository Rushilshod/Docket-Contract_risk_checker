import { Navigate, Route, Routes } from "react-router-dom"
import AppShell from "./components/AppShell"
import CheckTab from "./components/CheckTab"
import DraftTab from "./components/DraftTab"
import LawyersTab from "./components/LawyersTab"
import PageIntro from "./components/PageIntro"
import HomePage from "./pages/HomePage"
import DashboardPage from "./pages/DashboardPage"
import HowItWorksPage from "./pages/HowItWorksPage"
import ProfilePage from "./pages/ProfilePage"

function ReportRoute() {
  return (
    <>
      <PageIntro
        eyebrow="REPORT"
        title="Contract risk report"
        purpose="Open a report from a completed Check or Draft run"
        steps={[
          "The summary rates overall risk and lists priorities.",
          "Findings are grouped by category, severity or stage.",
          "Each finding shows the clause and statute evidence.",
          "Ask the assistant questions about the report.",
        ]}
      />
      <div className="empty-state">
        <h2>Report route ready</h2>
        <p>The formal report view is scheduled for the next phase. This route preserves the report URL and navigation.</p>
        <a className="primary-btn" href="/check">Open Check</a>
      </div>
    </>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<HomePage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="check" element={<><PageIntro eyebrow="CHECK" title="Upload and analyse" purpose="Check a contract against supported jurisdiction rules" steps={["Select jurisdiction and contract type.","Upload a PDF or DOCX, or load a sample.","Watch the five pipeline stages run.","Open the report."]} /><CheckTab /></>} />
        <Route path="report/:id" element={<ReportRoute />} />
        <Route path="draft" element={<><PageIntro eyebrow="DRAFT" title="Guided drafting" purpose="Assemble a draft from the vetted clause bank" steps={["Answer one short group of questions per step.","The preview updates as you type.","Docket assembles clauses from the clause bank.","Review warnings, then download after acknowledgement."]} /><DraftTab /></>} />
        <Route path="lawyers" element={<><PageIntro eyebrow="CONSULTATION" title="Find and request a consult" purpose="Review directory options and prepare a consultation request" steps={["Filter by jurisdiction, practice area and language.","Lawyers are suggested only with visible reasons.","Request a slot and choose what to share.","A request is not confirmed until the lawyer accepts."]} /><LawyersTab /></>} />
        <Route path="how-it-works" element={<HowItWorksPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
