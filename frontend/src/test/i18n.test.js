import { describe, expect, it } from "vitest"
import en from "../i18n/en.json"
import kn from "../i18n/kn.json"

function flatten(value, prefix = "", result = {}) {
  Object.entries(value).forEach(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key
    if (child && typeof child === "object" && !Array.isArray(child)) flatten(child, path, result)
    else result[path] = true
  })
  return result
}

describe("Docket i18n resources", () => {
  it("provides every English key in Kannada", () => {
    const englishKeys = flatten(en)
    const kannadaKeys = flatten(kn)
    const missing = Object.keys(englishKeys).filter((key) => !kannadaKeys[key])
    expect(missing).toEqual([])
  })

  it("marks Kannada translations for human and legal review", () => {
    expect(kn._review).toMatch(/TODO\(human\)/)
  })
})
