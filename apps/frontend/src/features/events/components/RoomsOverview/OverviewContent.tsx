import type { ComponentProps } from "react"

import { cn } from "@/lib/utils"

import type { RoomAssignments } from "@/features/events/api/room-assignments"
import type { TermRooms } from "@/features/events/api/rooms"
import { RoomAssignmentDialogs } from "@/features/events/components/RoomAssignmentDialogs"
import { confirmedWithoutRoom } from "@/features/events/components/RoomsOverview/lib/room-overview"
import { UnassignedPanel } from "@/features/events/components/UnassignedPanel/UnassignedPanel"
import type { useRoomAssignmentActions } from "@/features/events/hooks/useRoomAssignmentActions"
import type { useRoomDnd } from "@/features/events/hooks/useRoomDnd"
import { occupiedBeds } from "@/features/events/lib/room-assignment-labels"

import { NoOverviewRooms } from "./NoOverviewRooms"
import { OverviewPrintHeader } from "./OverviewPrintHeader"
import { OverviewRoomList } from "./OverviewRoomList"
import { WithoutRoomCard } from "./WithoutRoomCard"

export type OverviewContentProps = Pick<
  ComponentProps<typeof OverviewRoomList>,
  "pages" | "selection" | "listRef" | "controlsOf"
> & {
  term: TermRooms
  data: RoomAssignments
  actions: ReturnType<typeof useRoomAssignmentActions>
  dnd: ReturnType<typeof useRoomDnd>
  canEdit: boolean
  isPrintOnly: boolean
  isInRoomList: boolean
  isReadOnly: boolean
  highlightedParticipant?: string
  onAddRoom?: (trigger: HTMLButtonElement) => void
}

/** The rooms with their beds and the people without one; also what is printed. */
export function OverviewContent({
  term,
  data,
  actions,
  dnd,
  pages,
  selection,
  listRef,
  controlsOf,
  canEdit,
  isPrintOnly,
  isInRoomList,
  isReadOnly,
  highlightedParticipant,
  onAddRoom,
}: OverviewContentProps) {
  const hasRooms = data.rooms.length > 0
  const withoutRoom = confirmedWithoutRoom(data.unassigned)
  const hasUnassigned =
    data.unassigned.length > 0 || Boolean(canEdit && data.unassignedTeam?.length)

  return (
    <section
      className={cn("flex flex-col gap-6 print:text-black", isPrintOnly && "hidden print:flex")}
      data-print-area
    >
      <OverviewPrintHeader
        term={term}
        rooms={data.rooms}
      />
      {hasRooms ? (
        <OverviewRoomList
          rooms={data.rooms}
          pages={pages}
          selection={selection}
          listRef={listRef}
          isInRoomList={isInRoomList}
          isPrintOnly={isPrintOnly}
          controlsOf={controlsOf}
        />
      ) : (
        <NoOverviewRooms
          isInRoomList={isInRoomList}
          isReadOnly={isReadOnly}
          onAddRoom={onAddRoom}
        />
      )}
      {!isPrintOnly && (hasRooms || hasUnassigned) ? (
        <UnassignedPanel
          eventId={term.eventId}
          className={cn("print:hidden", isInRoomList && "rounded-none border-x-0 border-b-0")}
          highlightedParticipant={highlightedParticipant}
          isFullWidth
          unassigned={data.unassigned}
          unassignedTeam={canEdit ? data.unassignedTeam : undefined}
          onAssignTeam={canEdit ? actions.openTeam : undefined}
          isNobodyAssigned={data.rooms.every((room) => occupiedBeds(room) === 0)}
          hasRooms={hasRooms}
          isDragActive={dnd.dragged !== null && dnd.dragged.fromRoomId !== null}
          onAssign={canEdit ? (person) => actions.openAssign(person, null) : undefined}
        />
      ) : null}
      {/* The paper lists the confirmed people without a room as before. */}
      {hasRooms && withoutRoom.length > 0 ? <WithoutRoomCard people={withoutRoom} /> : null}
      {canEdit ? (
        <RoomAssignmentDialogs
          term={term}
          rooms={data.rooms}
          actions={actions}
        />
      ) : null}
    </section>
  )
}
