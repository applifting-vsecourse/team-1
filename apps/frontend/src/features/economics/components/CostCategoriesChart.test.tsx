import { render, screen, within } from "@testing-library/react"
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

    const rows = screen.getAllByRole("listitem")
    expect(rows).toHaveLength(3)
    const expected = [
      ["Transport", "CZK 34,750", "Paid: CZK 4,750 · Plan: CZK 30,000"],
      ["Food", "CZK 10,000", "Paid: CZK 0 · Plan: CZK 10,000"],
      ["Budget reserve", "CZK 15,250", "Paid: CZK 0 · Plan: CZK 15,250"],
    ]
    for (const [index, values] of expected.entries()) {
      const row = within(rows[index]!)
      for (const value of values) expect(row.getByText(value)).toBeVisible()
    }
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
