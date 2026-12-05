import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { formatCzk } from "@/lib/money"

import type { CostOverview } from "@/features/economics/api/costs"

import { ParticipantCostCard } from "./ParticipantCostCard"

const overview = {
  participantCount: 96,
  result: { costs: 459_600 },
  estimate: { averagePrice: 5200, priceSource: "PARTICIPATIONS", capacity: 120 },
} as CostOverview

const amount = (value: number) => formatCzk(value).replaceAll(" ", " ")

const rows = (data: CostOverview) => {
  render(<ParticipantCostCard overview={data} />)
  return screen.getAllByRole("definition").map((cell) => cell.textContent.replaceAll(" ", " "))
}

describe("ParticipantCostCard", () => {
  it("shows the price, the rounded cost per participant, the difference and the confirmed", () => {
    expect(rows(overview)).toEqual([amount(5200), amount(4788), `+${amount(412)}`, "96 / 120"])
    expect(screen.getByText(`+${formatCzk(412)}`.replaceAll(" ", " "))).toHaveClass(
      "text-status-success",
    )
  })

  it("marks a price below the cost", () => {
    const cells = rows({ ...overview, estimate: { ...overview.estimate, averagePrice: 4000 } })
    expect(cells[2]).toBe(`−${amount(788)}`)
    expect(screen.getAllByRole("definition")[2]).toHaveClass("text-status-critical")
  })

  it("has no cost nor difference without a participation", () => {
    expect(rows({ ...overview, participantCount: 0 })).toEqual([amount(5200), "–", "–", "0 / 120"])
  })

  it("shows only the count when no rooms are set up", () => {
    expect(rows({ ...overview, estimate: { ...overview.estimate, capacity: 0 } })[3]).toBe("96")
  })

  it("is not shown without a price", () => {
    render(
      <ParticipantCostCard
        overview={{ ...overview, estimate: { ...overview.estimate, averagePrice: null } }}
      />,
    )
    expect(screen.queryByRole("heading")).not.toBeInTheDocument()
  })
})
