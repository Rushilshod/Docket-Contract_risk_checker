export const SAMPLE_COMBINATIONS = [
  { jurisdiction: "india", domain: "nda_service", label: "India NDA / Service" },
  { jurisdiction: "uk", domain: "rental_tenancy", label: "UK Rental (England)" },
]

export function getSampleCombinationNotice(jurisdiction, domain) {
  let normalizedJurisdiction = String(jurisdiction).toLowerCase().replaceAll(" ", "_").replaceAll("-", "_")
  if (normalizedJurisdiction === "united_kingdom") normalizedJurisdiction = "uk"
  if (normalizedJurisdiction === "united_states") normalizedJurisdiction = "us"
  let normalizedDomain = String(domain).toLowerCase().trim()
  if (normalizedDomain === "nda / service agreement" || normalizedDomain === "nda_service_agreement" || normalizedDomain === "nda_service") normalizedDomain = "nda_service"
  else if (normalizedDomain === "rental / tenancy agreement" || normalizedDomain === "rental_tenancy_agreement" || normalizedDomain === "rental_tenancy") normalizedDomain = "rental_tenancy"
  const supported = SAMPLE_COMBINATIONS.some((item) =>
    item.jurisdiction === normalizedJurisdiction && item.domain === normalizedDomain
  )
  return supported ? null : "No sample for this combination. Sample reports are available only for India NDA / Service and UK Rental (England)."
}

export function createSampleData(today = new Date()) {
  const addDays = (days) => {
    const date = new Date(today)
    date.setHours(12, 0, 0, 0)
    date.setDate(date.getDate() + days)
    return date.toISOString().slice(0, 10)
  }

  const indiaReport = {
    id: "SAMPLE-RPT-INDIA-01",
    sample: true,
    jurisdiction: "india",
    domain: "nda_service",
    title: "Sample — India NDA / Service Agreement",
    generatedAt: today.toISOString(),
    findings: [
      { id: "F-01", title: "Indemnity allocation", severity: "high", category: "Liability", stage: "Signing", evidenceNode: "india:SRA:21", jurisdiction: "india" },
      { id: "F-02", title: "Compensation for partial loss", severity: "medium", category: "Payment", stage: "Performance", evidenceNode: "india:ICA:73", jurisdiction: "india" },
    ],
  }

  const ukReport = {
    id: "SAMPLE-RPT-UK-01",
    sample: true,
    jurisdiction: "uk",
    domain: "rental_tenancy",
    title: "Sample — UK Rental (England)",
    generatedAt: today.toISOString(),
    findings: [
      { id: "F-01", title: "Tenant fees restriction", severity: "high", category: "Payment", stage: "Signing", evidenceNode: "uk:TFA:1", jurisdiction: "uk" },
      { id: "F-02", title: "Rental rights status", severity: "medium", category: "Renewal", stage: "Termination", evidenceNode: "uk:RRA:2", jurisdiction: "uk" },
    ],
  }

  return {
    reports: [indiaReport, ukReport],
    deadlines: [
      { id: "DL-01", title: "Review cancellation deadline", reportId: ukReport.id, jurisdiction: "uk", dueDate: addDays(12), category: "Renewal" },
      { id: "DL-02", title: "Renewal notice", reportId: indiaReport.id, jurisdiction: "india", dueDate: addDays(28), category: "Renewal" },
    ],
    consultRequests: [
      { id: "CQ-01", lawyer: "Sample profile — property law", status: "requested", jurisdiction: "uk", reportId: ukReport.id },
    ],
  }
}
