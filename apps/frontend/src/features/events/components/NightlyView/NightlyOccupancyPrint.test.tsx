import { render, screen, within } from "@testing-library/react"
import { expect, it } from "vitest"

import { TooltipProvider } from "@/components/ui/tooltip"

import { NightlyOccupancyPrint } from "@/features/events/components/NightlyView/NightlyOccupancyPrint"

// jsdom checks the markup and selector contract but does not apply print media or paginate.
it("prints every room, night, stay marker and total across printable column groups", () => {
  const nights = Array.from({ length: 13 }, (_, index) => ({
    startsOn: `2027-07-${10 + index}`,
    endsOn: `2027-07-${11 + index}`,
    occupied: index,
  }))
  render(
    <TooltipProvider>
      <NightlyOccupancyPrint
        beds={16}
        nights={nights}
        rooms={[
          {
            id: "room",
            name: "Blue room",
            gender: "FEMALE",
            beds: 16,
            nights: nights.map(({ startsOn, occupied }) => ({
              startsOn,
              occupied,
              changes: [
                {
                  id: startsOn,
                  firstName: "Eva",
                  lastName: "Horáková",
                  kind: "arrival",
                },
              ],
            })),
          },
        ]}
      />
    </TooltipProvider>,
  )
  const groups = screen.getAllByRole("table", { name: "Nightly occupancy" })
  expect(groups.map((group) => within(group).getAllByRole("columnheader").length)).toEqual([8, 7])
  const dates = groups.flatMap((group) =>
    [...group.querySelectorAll<HTMLTimeElement>("thead time")].map((time) => time.dateTime),
  )
  expect(dates).toEqual(nights.map((night) => night.startsOn))
  for (const group of groups) {
    expect(group.parentElement).toHaveAttribute("data-slot", "table-container")
    expect(group.parentElement?.parentElement).toHaveClass(
      "print:[&>[data-slot=table-container]]:overflow-visible",
    )
    expect(within(group).getByRole("rowheader", { name: /Blue room/ })).toContainElement(
      within(group).getByRole("img", { name: "Women's" }),
    )
    expect(within(group).getByRole("rowheader", { name: "Occupied beds" })).toBeInTheDocument()
    expect(within(group).getAllByText("Late arrival: Eva Horáková").length).toBeGreaterThan(0)
  }
  expect(within(groups[1]!).getAllByText("12 / 16")).toHaveLength(2)
})
