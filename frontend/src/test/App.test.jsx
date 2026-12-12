import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"
import App from "../App"

const routes = ["/", "/dashboard", "/check", "/draft", "/lawyers", "/how-it-works", "/profile"]

describe("Docket routes", () => {
  routes.forEach((route) => {
    it(`renders ${route} without error`, () => {
      render(<MemoryRouter initialEntries={[route]}><App /></MemoryRouter>)
      expect(document.body).not.toBeEmptyDOMElement()
    })
  })

  it("provides primary navigation", () => {
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>)
    expect(screen.getByRole("navigation", { name: "Primary navigation" })).toBeInTheDocument()
  })
})
