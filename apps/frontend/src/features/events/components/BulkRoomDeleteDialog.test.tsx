import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import type { TermRooms } from "@/features/events/api/rooms"

import { BulkRoomDeleteDialog } from "./BulkRoomDeleteDialog"

const room = { extraBeds: 0, participants: [] }

describe(BulkRoomDeleteDialog.name, () => {
  it("shows short totals and offers the room breakdown on request", async () => {
    const user = userEvent.setup()
    render(
      <BulkRoomDeleteDialog
        term={{ roomMode: "GENDERED" } as TermRooms}
        rooms={[
          { ...room, id: "1", name: "First", gender: "FEMALE", capacity: 4, beds: 4 },
          { ...room, id: "2", name: "Second", gender: "MALE", capacity: 2, beds: 2 },
          {
            ...room,
            id: "3",
            name: "Family",
            gender: null,
            individual: true,
            capacity: 3,
            beds: 3,
          },
        ]}
        isPending={false}
        error={null}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
        onCloseAutoFocus={vi.fn()}
      />,
    )

    const dialog = within(screen.getByRole("dialog", { name: "Delete 3 empty rooms" }))
    expect(dialog.getByText("Rooms").parentElement).toHaveTextContent("Rooms3")
    expect(dialog.getByText("Beds").parentElement).toHaveTextContent("Beds9")
    expect(
      dialog.queryByText(/will be removed|they are empty|reduces the term/i),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole("tooltip", { hidden: true })).not.toBeInTheDocument()

    await user.click(dialog.getByRole("button", { name: "Room and bed breakdown" }))
    const tooltip = await screen.findByRole("tooltip", { hidden: true })
    expect(tooltip).toHaveTextContent("Women's: 1 room · 4 beds")
    expect(tooltip).toHaveTextContent("Men's: 1 room · 2 beds")
    expect(tooltip).toHaveTextContent("Individual: 1 room · 3 beds")
  })
})
