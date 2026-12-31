import { render, screen, within } from "@testing-library/react"
import { expect, it } from "vitest"

import { TooltipProvider } from "@/components/ui/tooltip"

import { NightlyOccupancyPrint } from "@/features/events/components/NightlyView/NightlyOccupancyPrint"

it("prints the nightly counts and stay changes for a twenty-bed room over a week", () => {
  const nights = [19, 20, 20, 20, 20, 19, 19].map((occupied, index) => ({
    startsOn: `2027-07-${10 + index}`,
    endsOn: `2027-07-${11 + index}`,
    occupied,
  }))
  const guest = { id: "guest", firstName: "Eva", lastName: "Horáková" }

  render(
    <TooltipProvider>
      <NightlyOccupancyPrint
        beds={20}
        nights={nights}
        rooms={[
          {
            id: "hall",
            name: "Dormitory",
            gender: "FEMALE",
            beds: 20,
            nights: nights.map(({ startsOn, occupied }, index) => ({
              startsOn,
              occupied,
              changes:
                index === 1
                  ? [{ ...guest, kind: "arrival" }]
                  : index === 5
                    ? [{ ...guest, kind: "departure" }]
                    : [],
            })),
          },
        ]}
      />
    </TooltipProvider>,
  )

  const tables = screen.getAllByRole("table", { name: "Nightly occupancy" })
  const cells = tables.flatMap((table) => {
    const room = within(table).getByRole("rowheader", { name: /Dormitory/ })
    return within(room.closest("tr")!).getAllByRole("cell")
  })
  expect(cells).toHaveLength(nights.length)
  nights.forEach(({ occupied }, index) => {
    expect(within(cells[index]!).getByText(`${occupied} / 20`)).toBeVisible()
  })
  expect(within(cells[1]!).getByText("Late arrival: Eva Horáková")).toBeInTheDocument()
  expect(within(cells[5]!).getByText("Early departure: Eva Horáková")).toBeInTheDocument()
})
