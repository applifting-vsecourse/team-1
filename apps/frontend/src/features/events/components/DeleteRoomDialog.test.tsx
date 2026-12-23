import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { i18n } from "@/i18n"
import { footerButtonNames } from "@/test/dialog-footer"

import { organizerEventKeys } from "@/features/events/api/queryKeys"
import type { Room, TermRooms } from "@/features/events/api/rooms"
import { DeleteRoomDialog } from "@/features/events/components/DeleteRoomDialog"

vi.mock("@/lib/api-client", () => ({ api: {}, apiErrorCode: () => undefined }))

/** One room of `beds` beds in a term that has `total` beds before the room is deleted. */
function renderDialog(
  roomMode: TermRooms["roomMode"],
  gender: Room["gender"],
  before: number,
  beds: number,
  isIndividual = false,
  occupiedBy = { FEMALE: 0, MALE: 0 },
  occupant?: "participant" | "team",
) {
  const room: Room = {
    id: "r1",
    name: "Room 1",
    capacity: beds,
    extraBeds: 0,
    beds,
    gender,
    individual: isIndividual,
    occupiedBy,
  }
  const term: TermRooms = {
    eventId: "e1",
    eventName: "Summer camp",
    organizationName: "Camp",
    termId: "t1",
    termName: "Week 1",
    startsOn: "2027-07-12",
    endsOn: "2027-07-18",
    roomMode,
    roomsPublished: false,
    rooms: [room],
    capacity: { FEMALE: before, MALE: before, total: before },
  }
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  client.setQueryData(organizerEventKeys.roomAssignments(term.eventId, term.termId), {
    rooms: [
      {
        id: room.id,
        participants: occupant === "participant" ? [{ status: "CONFIRMED" }] : [],
        team: occupant === "team" ? [{ teamMemberTermId: "team-stay" }] : [],
      },
    ],
    unassigned: [],
  })
  render(
    <QueryClientProvider client={client}>
      <DeleteRoomDialog
        term={term}
        room={room}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />
    </QueryClientProvider>,
  )
}

afterEach(async () => {
  await act(() => i18n.changeLanguage("en"))
})

it("puts Cancel before the destructive action (#757)", () => {
  renderDialog("SHARED", "FEMALE", 6, 1)
  const names = footerButtonNames()
  expect(names).toHaveLength(2)
  expect(names[1]).toMatch(/^Delete/)
})

describe("DeleteRoomDialog capacity impact", () => {
  it.each([0, 1, 2, 4, 5, 22])(
    "shows the capacity change with %i beds left in both languages",
    async (after) => {
      renderDialog("SHARED", null, 5 + after, 5)
      expect(screen.getByText(`Capacity: ${5 + after} → ${after}`)).toBeVisible()

      await act(() => i18n.changeLanguage("cs"))
      expect(screen.getByText(`Kapacita: ${5 + after} → ${after}`)).toBeVisible()
    },
  )

  it.each([
    { gender: "FEMALE", english: "Women’s capacity", czech: "Kapacita žen" },
    { gender: "MALE", english: "Men’s capacity", czech: "Kapacita mužů" },
  ] as const)(
    "labels the capacity change for $english in both languages",
    async ({ gender, english, czech }) => {
      renderDialog("GENDERED", gender, 7, 5)
      expect(screen.getByText(`${english}: 7 → 2`)).toBeVisible()

      await act(() => i18n.changeLanguage("cs"))
      expect(screen.getByText(`${czech}: 7 → 2`)).toBeVisible()
    },
  )

  it("keeps only the capacity warning, without repeated rows", async () => {
    await act(() => i18n.changeLanguage("cs"))
    renderDialog("GENDERED", "FEMALE", 7, 5)
    expect(screen.getByText("Kapacita žen: 7 → 2")).toBeVisible()
    expect(screen.queryByText(/má 5 míst/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Room 1 · Dámský/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Pokoj zmizí/)).not.toBeInTheDocument()
  })

  // The beds of an individual room are in the capacity only while occupied.
  it("tells how the capacity of each gender drops when an occupied individual room goes", async () => {
    renderDialog("GENDERED", null, 10, 4, true, { FEMALE: 2, MALE: 1 })
    expect(screen.getByText("Women’s capacity: 10 → 8 · Men’s capacity: 10 → 9")).toBeVisible()
    expect(
      screen.getByText(
        "Its beds counted towards the capacity only while occupied. The people in the room (3) are left without a bed.",
      ),
    ).toBeInTheDocument()

    await act(() => i18n.changeLanguage("cs"))
    expect(screen.getByText("Kapacita žen: 10 → 8 · Kapacita mužů: 10 → 9")).toBeVisible()
  })

  it("says the capacity stays the same when an empty individual room goes", () => {
    renderDialog("GENDERED", null, 10, 4, true)
    expect(
      screen.getByText("The room is empty, the capacity of the term stays the same."),
    ).toBeInTheDocument()
  })
})

it.each(["participant", "team"] as const)(
  "disables deletion when the room has a %s assignment",
  (occupant) => {
    renderDialog("SHARED", null, 3, 1, false, undefined, occupant)
    expect(screen.getByText("Move everyone assigned to this room first.")).toBeVisible()
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled()
  },
)
