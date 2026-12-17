import { isSupported } from "../data/realOptions"
import { GRAPH_SAMPLE } from "../data/graph.sample"

export const PIPELINE_STEPS = [
  "Ingesting & segmenting document",
  "Classifying clauses (jurisdiction + deal type)",
  "Checking against missing-clause checklist",
  "Retrieving grounded statute passages",
  "Scoring risk & assembling explanation",
]

function normalizeJurisdictionName(value) {
  const map = {
    India: "india",
    "United Kingdom": "uk",
    "United States": "us",
  }
  return map[value] ?? value.toLowerCase()
}

function normalizeDomainName(value) {
  const normalized = value
    .toLowerCase()
    .replace(/\s*\/\s*/g, "_")
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_]/g, "")

  const map = {
    nda_service_agreement: "nda_service",
    rental_tenancy_agreement: "rental_tenancy",
  }

  return map[normalized] ?? normalized
}

function updateStep(onStep, index) {
  onStep?.(index)
}

const API_BASE_URL = "http://127.0.0.1:8000"

export async function fetchInterviewSchema(jurisdiction, domain) {
  const normJ = normalizeJurisdictionName(jurisdiction)
  const normD = normalizeDomainName(domain)
  const response = await fetch(`${API_BASE_URL}/api/interview-schema/${normJ}/${normD}`)
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "API_ERROR" }))
    throw new Error(error.detail || "API_ERROR")
  }
  return response.json()
}

export async function runCheck({ jurisdiction, domain, file, onStep }) {
  if (!isSupported(jurisdiction, domain)) {
    throw new Error("UNSUPPORTED_COMBINATION")
  }
  if (!file) {
    throw new Error("FILE_REQUIRED")
  }

  const formData = new FormData()
  formData.append("jurisdiction", normalizeJurisdictionName(jurisdiction))
  formData.append("domain", normalizeDomainName(domain))
  formData.append("file", file)

  for (let i = 0; i < PIPELINE_STEPS.length; i++) {
    updateStep(onStep, i)
    await new Promise((resolve) => setTimeout(resolve, 220))
  }

  const response = await fetch(`${API_BASE_URL}/api/check`, {
    method: "POST",
    body: formData,
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "API_ERROR" }))
    throw new Error(error.detail || "API_ERROR")
  }

  return response.json()
}

export async function runDraft({ jurisdiction, domain, answers, onStep }) {
  if (!isSupported(jurisdiction, domain)) {
    throw new Error("UNSUPPORTED_COMBINATION")
  }

  for (let i = 0; i < PIPELINE_STEPS.length; i++) {
    updateStep(onStep, i)
    await new Promise((resolve) => setTimeout(resolve, 200))
  }

  const response = await fetch(`${API_BASE_URL}/api/draft`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      jurisdiction: normalizeJurisdictionName(jurisdiction),
      domain: normalizeDomainName(domain),
      answers,
    }),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "API_ERROR" }))
    throw new Error(error.detail || "API_ERROR")
  }

  return response.json()
}

export async function chatWithReport(reportId, messages) {
  const response = await fetch(`${API_BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ report_id: reportId, messages }),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "CHAT_ERROR" }))
    throw new Error(error.detail || "CHAT_ERROR")
  }
  return response.json()
}

export async function exportDraft(draftId, format, draftText, acknowledged) {
  const response = await fetch(`${API_BASE_URL}/api/draft/export`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ draft_id: draftId, format, draft_text: draftText, acknowledged }),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "EXPORT_ERROR" }))
    throw new Error(error.detail || "EXPORT_ERROR")
  }
  return { blob: await response.blob(), disposition: response.headers.get("Content-Disposition") }
}

export async function listLawyers(jurisdiction, practiceArea) {
  const params = new URLSearchParams()
  if (jurisdiction) params.set("jurisdiction", jurisdiction)
  if (practiceArea) params.set("practice_area", practiceArea)
  const response = await fetch(`${API_BASE_URL}/api/lawyers?${params}`)
  if (!response.ok) throw new Error("LAWYERS_ERROR")
  return response.json()
}

export async function fetchGraph(jurisdiction) {
  const key = jurisdiction === "uk" ? "uk" : "india"
  try {
    const response = await fetch(`${API_BASE_URL}/api/graph/${key}`)
    if (!response.ok) throw new Error("GRAPH_ERROR")
    return await response.json()
  } catch {
    return GRAPH_SAMPLE[key]
  }
}
