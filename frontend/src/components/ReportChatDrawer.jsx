import { useState } from "react"
import { chatWithReport } from "../api/client"

const suggestions = ["What are the biggest risks?", "Explain F-02 simply", "What should I negotiate?", "When must I cancel to avoid renewal?"]

export default function ReportChatDrawer({ report, open, onClose }) {
  const [messages, setMessages] = useState([])
  const [question, setQuestion] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  async function ask(text) {
    const value = (text || question).trim()
    if (!value) return
    setLoading(true); setError("")
    const next = [...messages, { role: "user", content: value }]
    setMessages(next); setQuestion("")
    try {
      const result = await chatWithReport(report.reportId, next)
      setMessages([...next, { role: "assistant", content: result.answer }])
    } catch (e) {
      setError(e.message || "Unable to answer. Please retry.")
    } finally { setLoading(false) }
  }

  if (!open) return null
  return (
    <aside className="chat-drawer" aria-label="Ask about this report">
      <div className="chat-header"><strong>Ask about this report</strong><button onClick={onClose} aria-label="Close">×</button></div>
      <div className="chat-disclaimer">AI-generated, not legal advice.</div>
      <div className="chat-suggestions">{suggestions.map((s) => <button key={s} onClick={() => ask(s)}>{s}</button>)}</div>
      <div className="chat-messages">{messages.map((m, i) => <div className={`chat-message ${m.role}`} key={i}>{m.content}</div>)}</div>
      {error && <div className="unsupported-box">{error} <button onClick={() => ask(question)}>Retry</button></div>}
      <form className="chat-form" onSubmit={(e) => { e.preventDefault(); ask() }}>
        <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask about a finding or evidence" />
        <button className="primary-btn" disabled={loading}>{loading ? "Thinking…" : "Send"}</button>
      </form>
    </aside>
  )
}
