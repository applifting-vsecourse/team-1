import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { RoomBeds } from "@/features/participant/components/RoomBeds"

describe("RoomBeds", () => {
  it("shows the named occupants and vacant beds", () => {
    render(
      <RoomBeds
        occupancy={{
          beds: 3,
          occupants: [
            { firstName: "Jana", initials: "JN", isSelf: true },
            { firstName: "Eva", initials: "EČ", isSelf: false },
          ],
        }}
      />,
    )
    expect(screen.getByRole("list", { name: "Beds" })).toBeVisible()
    expect(screen.getByText("Jana")).toBeVisible()
    expect(screen.getByText("(you)")).toBeInTheDocument()
    expect(screen.getByText("Eva")).toBeVisible()
    expect(screen.getByText("EČ")).toBeVisible()
    expect(screen.getAllByRole("listitem")).toHaveLength(3)
    expect(screen.getByText("Vacant")).toBeVisible()
  })

  it("keeps the number of vacant slots bounded for an unusually large room", () => {
    render(
      <RoomBeds
        occupancy={{
          beds: 1000,
          occupants: [{ firstName: "Jana", initials: "JN", isSelf: true }],
        }}
      />,
    )
    expect(screen.getAllByRole("listitem")).toHaveLength(21)
  })
})
