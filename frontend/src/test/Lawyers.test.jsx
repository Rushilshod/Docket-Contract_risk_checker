import { describe, expect, it } from "vitest"
import { LAWYERS_SAMPLE } from "../data/lawyers.sample"
import { filterAndSortLawyers, generateSlots, getNextSlot } from "../utils/lawyerUtils"

describe("fictional lawyer directory", () => {
  it("provides exactly ten profiles", () => {
    expect(LAWYERS_SAMPLE).toHaveLength(10)
  })

  it("keeps every profile fictional-labelling compatible", () => {
    expect(LAWYERS_SAMPLE.every((lawyer) => lawyer.id && lawyer.name)).toBe(true)
  })

  it("generates deterministic slots", () => {
    const today = new Date("2026-12-16T12:00:00Z")
    expect(generateSlots("lawyer-in-01", today)).toEqual(generateSlots("lawyer-in-01", today))
    expect(generateSlots("lawyer-in-01", today)).toHaveLength(14)
  })

  it("ranks Kannada-speaking profiles first in Kannada mode", () => {
    const sorted = filterAndSortLawyers(LAWYERS_SAMPLE, {}, "kn")
    const firstKannadaIndex = sorted.findIndex((lawyer) => lawyer.languages.some((language) => language.name === "Kannada"))
    expect(firstKannadaIndex).toBe(0)
  })

  it("filters by language", () => {
    const result = filterAndSortLawyers(LAWYERS_SAMPLE, { language:"Welsh" }, "en")
    expect(result).toHaveLength(1)
    expect(result[0].languages.some((language) => language.name === "Welsh")).toBe(true)
  })

  it("returns a stable next slot", () => {
    const today = new Date("2026-12-16T12:00:00Z")
    expect(getNextSlot("lawyer-uk-03", today).id).toBe(getNextSlot("lawyer-uk-03", today).id)
  })
})
