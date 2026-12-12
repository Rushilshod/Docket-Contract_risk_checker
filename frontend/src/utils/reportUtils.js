export function daysRemaining(targetDate, today = new Date()) {
  const due = new Date(`${targetDate}T12:00:00`)
  const start = new Date(today)
  start.setHours(12, 0, 0, 0)
  const difference = due.getTime() - start.getTime()
  return Math.ceil(difference / (24 * 60 * 60 * 1000))
}

export function deriveSummary(findings = []) {
  return findings.reduce((summary, finding) => {
    if (finding.severity === "high") summary.high += 1
    else if (finding.severity === "medium") summary.medium += 1
    else if (finding.severity === "ok") summary.ok += 1
    return summary
  }, { high: 0, medium: 0, missing: 0, ok: 0 })
}

export function groupFindings(findings = [], groupBy = "category") {
  const groups = {}
  findings.forEach((finding) => {
    const key = groupBy === "severity"
      ? finding.severity
      : groupBy === "stage"
        ? finding.stage
        : finding.category || "Other"
    if (!groups[key]) groups[key] = []
    groups[key].push(finding)
  })
  return groups
}
