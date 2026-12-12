import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"
import App from "../App"
import { createSampleData, getSampleCombinationNotice } from "../data/sampleData"
import { daysRemaining, deriveSummary, groupFindings } from "../utils/reportUtils"

describe("Phase 3 pages", () => {
  ["/", "/dashboard", "/how-it-works", "/profile"].forEach((route) => {
    it(`renders ${route}`, () => {
      render(<MemoryRouter initialEntries={[route]}><App /></MemoryRouter>)
      expect(document.body).not.toBeEmptyDOMElement()
    })
  })
})

describe("report utilities", () => {
  it("derives summary counts from findings", () => {
    expect(deriveSummary([
      { severity: "high" }, { severity: "medium" }, { severity: "ok" }, { severity: "high" },
    ])).toEqual({ high: 2, medium: 1, missing: 0, ok: 1 })
  })

  it("groups and does not duplicate findings", () => {
    const findings = [{ id: "F-1", category: "Payment", stage: "Signing", severity: "high" }, { id: "F-2", category: "Payment", stage: "Performance", severity: "medium" }]
    const groups = groupFindings(findings, "category")
    expect(groups.Payment).toHaveLength(2)
  })

  it("calculates days remaining", () => {
    expect(daysRemaining("2026-12-22", new Date("2026-12-10T12:00:00"))).toBe(12)
  })

  it("limits sample reports to two combinations", () => {
    expect(getSampleCombinationNotice("India", "NDA / Service Agreement")).toBeNull()
    expect(getSampleCombinationNotice("United Kingdom", "Rental / Tenancy Agreement")).toBeNull()
    expect(getSampleCombinationNotice("United States", "Rental / Tenancy Agreement")).toContain("No sample")
  })

  it("keeps sample evidence within its jurisdiction", () => {
    const sample = createSampleData(new Date("2026-12-10T12:00:00"))
    sample.reports.forEach((report) => {
      report.findings.forEach((finding) => {
        expect(finding.evidenceNode.startsWith(`${report.jurisdiction}:`)).toBe(true)
      })
    })
  })
})
