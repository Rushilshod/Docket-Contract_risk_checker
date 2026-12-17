const DAY_MS = 24 * 60 * 60 * 1000

function stableHash(value) {
  let hash = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export function generateSlots(lawyerId, today = new Date()) {
  const start = new Date(today)
  start.setHours(12, 0, 0, 0)
  const hash = stableHash(lawyerId)
  const slots = []
  for (let dayOffset = 1; dayOffset <= 14; dayOffset += 1) {
    const date = new Date(start.getTime() + dayOffset * DAY_MS)
    const minuteOffset = [540, 660, 780, 930][(hash + dayOffset) % 4]
    const hour = Math.floor(minuteOffset / 60)
    const minute = minuteOffset % 60
    date.setHours(hour, minute, 0, 0)
    const end = new Date(date.getTime() + 30 * 60 * 1000)
    slots.push({
      id: `${lawyerId}-${date.toISOString().slice(0, 10)}-${minuteOffset}`,
      start,
      end,
      startIso: date.toISOString(),
      endIso: end.toISOString(),
      dateLabel: date.toISOString().slice(0, 10),
    })
  }
  return slots
}

export function getNextSlot(lawyerId, today = new Date()) {
  return generateSlots(lawyerId, today)[0]
}

export function filterAndSortLawyers(lawyers, filters, interfaceLanguage = "en") {
  const query = (filters.query || "").trim().toLowerCase()
  const filtered = lawyers.filter((lawyer) => {
    const searchable = [lawyer.name, lawyer.city, lawyer.headline, ...lawyer.practiceAreas, ...lawyer.languages.map((l) => l.name)].join(" ").toLowerCase()
    return (!query || searchable.includes(query))
      && (!filters.jurisdiction || lawyer.jurisdiction === filters.jurisdiction)
      && (!filters.practiceArea || lawyer.practiceAreas.includes(filters.practiceArea))
      && (!filters.language || lawyer.languages.some((l) => l.name === filters.language))
      && (!filters.mode || lawyer.modes.includes(filters.mode))
      && (!filters.city || lawyer.city === filters.city)
  })

  return filtered.sort((a, b) => {
    if (interfaceLanguage === "kn") {
      const aKannada = a.languages.some((l) => l.name === "Kannada")
      const bKannada = b.languages.some((l) => l.name === "Kannada")
      if (aKannada !== bKannada) return aKannada ? -1 : 1
    }
    return getNextSlot(a.id).startIso.localeCompare(getNextSlot(b.id).startIso)
  })
}

export function getReportRecommendations(report, deadline) {
  if (!report) return []
  const reasons = []
  const findings = report.findings || []
  if (findings.some((finding) => finding.severity === "high")) reasons.push("High-risk finding")
  if (findings.filter((finding) => finding.severity === "medium").length >= 3) reasons.push("Three or more medium-risk findings")
  if (Array.isArray(report.missingClauses) && report.missingClauses.some((item) => item.critical)) reasons.push("Missing critical clause")
  if (deadline) reasons.push("Cancellation deadline within 30 days")
  return reasons
}

export function createIcs(lawyer, slot, mode, language, shareScope, reference) {
  const dt = new Date(slot.startIso)
  const end = new Date(slot.endIso)
  const stamp = (value) => value.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z")
  const escapeText = (value) => String(value).replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/;/g, "\\;").replace(/\n/g, "\\n")
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Docket//Sample Consultation Request//EN",
    "BEGIN:VEVENT",
    `UID:${escapeText(reference)}@docket.local`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(dt)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escapeText(`Docket consultation request — ${lawyer.name}`)}`,
    `DESCRIPTION:${escapeText(`Status: Requested. Mode: ${mode}. Language: ${language}. Sharing: ${shareScope}. This request is not confirmed.`)}`,
    "STATUS:TENTATIVE",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n")
}
