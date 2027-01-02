import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import type { AssignmentParticipant } from "@/features/events/api/room-assignments"
import { NoAssignmentRooms } from "@/features/events/components/RoomAssignmentsCard/NoAssignmentRooms"
import { RoomListHeader } from "@/features/events/components/RoomsManager/RoomListHeader"
import { RoomRowMenu } from "@/features/events/components/RoomsManager/RoomRowMenu"
import { NoOverviewRooms } from "@/features/events/components/RoomsOverview/NoOverviewRooms"
import { ParticipantBedMenu } from "@/features/events/components/RoomsOverview/ParticipantBedMenu"
import type { RoomControls } from "@/features/events/components/RoomsOverview/types"
import { RoomsViewToolbar } from "@/features/events/components/RoomsViewToolbar"

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
  },
)

const terms = [{ id: "t1", name: null, startsOn: "2027-07-01", endsOn: "2027-07-08" }]

describe("Accommodation buttons", () => {
  describe.each(["assignment", "overview", "nightly"] as const)("%s toolbar", (view) => {
    it("prints with an icon and text, and collapses to a labelled icon below 1280 px", () => {
      render(
        <RoomsViewToolbar
          view={view}
          onSelectView={vi.fn()}
          selectedTermId="t1"
          terms={terms}
          onSelectTerm={vi.fn()}
          wishCount={0}
          isPrintDisabled={false}
        />,
      )
      const print = screen.getByRole("button", { name: "Print" })
      expect(print.querySelector("svg")).not.toBeNull()
      expect(print).toHaveAttribute("data-variant", "outline")
      expect(print).toHaveAttribute("data-size", "lg")
      // Below 1280 px only the icon is left, as a 44 px square.
      expect(print).toHaveClass("max-xl:w-11", "max-xl:px-0")
      expect(print.querySelector("span")).toHaveClass("max-xl:sr-only")
      expect(print.querySelector("span")).toHaveTextContent("Print")
      // Term select and print share one row, also on a phone.
      expect(print).toHaveClass("col-start-2", "row-start-2")
      expect(screen.getByRole("combobox")).toHaveClass("col-start-1", "row-start-2")
    })
  })

  it("shows two arrows and text on Collapse all / Expand all", () => {
    const { rerender } = render(
      <RoomListHeader
        eventId="e1"
        roomMode="GENDERED"
        isAnyBedListOpen
        canCopy={false}
        onToggleBeds={vi.fn()}
        onAddRoom={vi.fn()}
        onCopyRooms={vi.fn()}
        onChangeMode={vi.fn()}
      />,
    )
    const collapse = screen.getByRole("button", { name: "Collapse all" })
    expect(collapse.querySelector("svg")).toHaveClass("lucide-chevrons-down-up")
    expect(collapse).toHaveClass("max-lg:hidden")
    rerender(
      <RoomListHeader
        eventId="e1"
        roomMode="GENDERED"
        isAnyBedListOpen={false}
        canCopy={false}
        onToggleBeds={vi.fn()}
        onAddRoom={vi.fn()}
        onCopyRooms={vi.fn()}
        onChangeMode={vi.fn()}
      />,
    )
    expect(screen.getByRole("button", { name: "Expand all" }).querySelector("svg")).toHaveClass(
      "lucide-chevrons-up-down",
    )
  })

  it.each([
    [
      "rooms overview",
      <NoOverviewRooms
        key="o"
        isInRoomList={false}
        isReadOnly={false}
        onAddRoom={vi.fn()}
      />,
    ],
    [
      "room assignments",
      <NoAssignmentRooms
        key="a"
        onAddRoom={vi.fn()}
      />,
    ],
  ])("keeps the plus on Add room in the empty state of %s", (_name, ui) => {
    render(ui)
    const add = screen.getByRole("button", { name: "Add room" })
    expect(add.querySelector("svg")).toHaveClass("lucide-plus")
  })

  it("names the room in the ⋯ of a room row and makes it 32 px (44 px on a phone)", () => {
    render(
      <RoomRowMenu
        name="Blue"
        roomType="STANDARD"
        gender={null}
        isLockPending={false}
        onAction={vi.fn()}
      />,
    )
    const more = screen.getByRole("button", { name: "Room actions – Blue" })
    expect(more).toHaveAttribute("data-size", "icon-sm")
    expect(more).toHaveClass("size-8", "max-md:size-control")
  })

  it("names the participant in the ⋯ of a participant and makes it 32 px (44 px on a phone)", () => {
    const participant = { firstName: "Jana", lastName: "Nováková" } as AssignmentParticipant
    render(
      <ParticipantBedMenu
        participant={participant}
        controls={{} as RoomControls}
      />,
    )
    const more = screen.getByRole("button", { name: "Actions for Jana Nováková" })
    expect(more).toHaveAttribute("data-size", "icon-sm")
    expect(more).toHaveClass("size-8", "max-md:size-control")
  })
})
