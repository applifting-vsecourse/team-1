import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import type { NightlyOccupancy } from "@/features/events/api/rooms"
import { NightlyOccupancyCards } from "@/features/events/components/NightlyView/NightlyOccupancyCards"

const nights = Array.from({ length: 14 }, (_, index) => {
  const startsOn = `2027-07-${10 + index}`
  const endsOn = `2027-07-${11 + index}`
  return { startsOn, endsOn, occupied: index < 3 ? 2 : 3 }
})
const report: NightlyOccupancy = {
  beds: 9,
  nights,
  rooms: [
    {
      id: "changing",
      name: "Changing room",
      gender: "FEMALE",
      beds: 4,
      nights: nights.map(({ startsOn, occupied }, index) => ({
        startsOn,
        occupied: occupied - 1,
        changes:
          index === 3
            ? [{ id: "a1", firstName: "Eva", lastName: "Horáková", kind: "arrival" }]
            : [],
      })),
    },
    {
      id: "constant",
      name: "Constant room",
      gender: null,
      beds: 5,
      nights: nights.map(({ startsOn }) => ({ startsOn, occupied: 1, changes: [] })),
    },
  ],
}

describe("NightlyOccupancyCards", () => {
  it("shows occupancy periods and expands only the selected room", async () => {
    const user = userEvent.setup()
    render(<NightlyOccupancyCards {...report} />)

    const room = within(screen.getByRole("region", { name: "Changing room" }))
    const constant = within(screen.getByRole("region", { name: "Constant room" }))
    const total = within(screen.getByRole("region", { name: "Occupied beds" }))
    const toggle = room.getByRole("button", { name: "Show all nights (14)" })
    const totalToggle = total.getByRole("button", { name: "Show all nights (14)" })

    expect(room.getByText("Beds: 4")).toBeVisible()
    expect(room.getByRole("img", { name: "Women's" })).toBeVisible()
    expect(room.getAllByRole("listitem")).toHaveLength(2)
    expect(room.getAllByRole("listitem")[1]).toHaveTextContent("Tue 13 Jul – Fri 23 Jul")
    expect(room.getByText("Eva Horáková")).toBeVisible()
    expect(room.queryByText("late arrival")).not.toBeInTheDocument()
    expect(room.getByText("Late arrival: Eva Horáková")).toHaveClass("sr-only")
    expect(constant.getByText("All nights")).toBeVisible()
    expect(constant.getByText("1 / 5")).toBeVisible()
    expect(constant.queryByRole("button")).not.toBeInTheDocument()
    expect(total.getAllByRole("listitem")).toHaveLength(2)

    await user.click(toggle)

    expect(toggle).toHaveAttribute("aria-expanded", "true")
    expect(toggle).toHaveAccessibleName("Show changes only")
    expect(room.getAllByRole("listitem")).toHaveLength(14)
    expect(room.getAllByRole("listitem")[3]).toHaveTextContent("Eva Horáková")
    expect(total.getAllByRole("listitem")).toHaveLength(2)

    await user.click(toggle)

    expect(toggle).toHaveAttribute("aria-expanded", "false")
    expect(room.getAllByRole("listitem")).toHaveLength(2)

    await user.click(totalToggle)

    expect(total.getAllByRole("listitem")).toHaveLength(14)
    expect(room.getAllByRole("listitem")).toHaveLength(2)
  })
})
