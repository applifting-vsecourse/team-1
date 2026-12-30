import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { CostCategoriesChart } from "@/features/economics/components/CostCategoriesChart"

const categories = [
  { id: "transport", name: "Transport", forecast: 34_750, paid: 4750 },
  { id: "food", name: "Food", forecast: 10_000, paid: 0 },
]

describe("CostCategoriesChart", () => {
  it("shows the reserve as the last row, with only what is not in a category", () => {
    render(
      <CostCategoriesChart
        categories={categories}
        reserve={{ forecast: 15_250, paid: 0 }}
      />,
    )

    const rows = screen
      .getAllByRole("listitem")
      .map((row) => row.textContent.replaceAll("\u00a0", " "))
    expect(rows).toHaveLength(3)
    expect(rows[2]).toContain("Budget reserve")
    expect(rows[2]).toContain("CZK 15,250")
    // Nothing is counted twice: the rows add up to the costs of the event.
    expect(34_750 + 10_000 + 15_250).toBe(60_000)
  })

  it("shows the reserve alone when no category has costs", () => {
    render(
      <CostCategoriesChart
        categories={[]}
        reserve={{ forecast: 20_000, paid: 0 }}
      />,
    )

    expect(screen.getByText("Budget reserve")).toBeVisible()
  })

  it("is empty without categories and a reserve", () => {
    const { container } = render(<CostCategoriesChart categories={[]} />)

    expect(container).toBeEmptyDOMElement()
  })
})
