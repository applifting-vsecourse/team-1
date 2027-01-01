import { useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"

import {
  roomAssignmentsQueryOptions,
  type AssignmentRoom,
} from "@/features/events/api/room-assignments"
import { RoomAssignmentDialogs } from "@/features/events/components/RoomAssignmentDialogs"
import { useRoomPlacement } from "@/features/events/components/RoomAssignmentsCard/hooks/useRoomPlacement"
import { useRoomSearch } from "@/features/events/components/RoomAssignmentsCard/hooks/useRoomSearch"
import { useScrolledOut } from "@/features/events/components/RoomAssignmentsCard/hooks/useScrolledOut"
import { RoomDndLayer } from "@/features/events/components/RoomDndLayer/RoomDndLayer"
import { UnassignedPanel } from "@/features/events/components/UnassignedPanel/UnassignedPanel"
import { useRoomAssignmentActions } from "@/features/events/hooks/useRoomAssignmentActions"
import { useRoomDnd } from "@/features/events/hooks/useRoomDnd"
import type { RoomPaging } from "@/features/events/hooks/useRoomPaging"
import { occupiedBeds } from "@/features/events/lib/room-assignment-labels"
import { hasOnlySharedRooms, warningsOfRoom } from "@/features/events/lib/room-warnings"

import { AssignmentRoomList } from "./AssignmentRoomList"
import { NoAssignmentRooms } from "./NoAssignmentRooms"
import { RoomWarningsSummary } from "./RoomWarningsSummary"
import { StickyUnassignedCount } from "./StickyUnassignedCount"
import type { AssignmentRoomProps } from "./types"

type Term = { eventId: string; termId: string; startsOn: string; endsOn: string }

// Who sleeps where in one term: the unassigned participants (confirmed and to evaluate) and the
// rooms with their people. A participant is dragged onto a room (mouse, or a long press on touch)
// or assigned through the "Assign" dialog; people in a room open a menu to move or remove them.
// Figma (Design system v2): #632 · kapacita a akce řádku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-147299 (360 px: 27782-147612)
// Approved pattern (#728, no frame): paged rooms · https://github.com/applifting-vsecourse/team-1/issues/728#issuecomment-7219623249
// Approved improvements over the frames (review): structured summary, separate name and
// gender columns, louder count, paged unassigned list, drag on touch, restructured dialog.
export function RoomAssignmentsCard({
  term,
  roomActions,
  onAddRoom,
  paging,
  openRoomIds,
  onToggleRoom,
}: {
  term: Term
  openRoomIds: ReadonlySet<string>
  onToggleRoom: (roomId: string) => void
  /** Edit / delete / extra-bed actions of one room, owned by the rooms page. */
  roomActions: (roomId: string) => ReactNode
  onAddRoom: (trigger: HTMLButtonElement) => void
  /** The page of the rooms. */
  paging?: RoomPaging
}) {
  const { t } = useTranslation("events")
  const query = useQuery(roomAssignmentsQueryOptions(term.eventId, term.termId))
  const { markPlaced, placementSequence } = useRoomPlacement(term.termId)
  const actions = useRoomAssignmentActions(term, (room) => markPlaced(room.id))
  // The panel renders only once the data is there, so it is tracked as state, not as a ref object.
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)
  const isPanelScrolledOut = useScrolledOut(panel)
  const dnd = useRoomDnd(actions, query.data)
  const data = query.data
  const { search, changeSearch, pages } = useRoomSearch({
    rooms: data?.rooms,
    isFetching: query.isFetching,
    paging,
  })
  if (!data) {
    return query.isError ? (
      <ErrorState
        title={t("roomAssignments.loadFailed")}
        error={query.error}
        onRetry={() => {
          void query.refetch()
        }}
      />
    ) : (
      <LoadingState />
    )
  }

  const hasRooms = data.rooms.length > 0
  const isNobodyAssigned = data.rooms.every((room) => occupiedBeds(room) === 0)
  const unassignedTeam = data.unassignedTeam ?? []
  const unassignedCount = data.unassigned.length + unassignedTeam.length

  const roomProps = (room: AssignmentRoom): AssignmentRoomProps => ({
    room,
    term,
    isParticipantsOpen: openRoomIds.has(room.id),
    onToggleParticipants: () => onToggleRoom(room.id),
    placementSequence: placementSequence(room.id),
    isEligible: dnd.isEligible(room),
    warnings: warningsOfRoom(data.warnings, room.id),
    onAcknowledge: actions.acknowledge,
    isDragActive: dnd.dragged !== null,
    actions: roomActions(room.id),
    peopleActions: {
      onMoveParticipant: (participant) => actions.openAssign(participant, room.id),
      onRemoveParticipant: (participant) => actions.removeFromRoom(participant, room),
      onToggleLock: (participant) => actions.toggleLock(participant, room),
      onMoveTeam: (member) => actions.openTeam(member, room.id),
      onRemoveTeam: (member) => actions.changeTeamBed(member, room),
    },
  })

  return (
    <RoomDndLayer dnd={dnd}>
      <div className="flex flex-col gap-4">
        <RoomWarningsSummary
          data={data}
          isSharedMode={hasOnlySharedRooms(data.rooms)}
        />
        {isPanelScrolledOut ? (
          <StickyUnassignedCount
            count={unassignedCount}
            hasTeam={unassignedTeam.length > 0}
            isAllDone={unassignedCount === 0 && !isNobodyAssigned}
          />
        ) : null}
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
          <UnassignedPanel
            eventId={term.eventId}
            panelRef={setPanel}
            unassigned={data.unassigned}
            isNobodyAssigned={isNobodyAssigned}
            hasRooms={hasRooms}
            isDragActive={dnd.dragged !== null && dnd.dragged.fromRoomId !== null}
            className="xl:sticky xl:top-20 xl:w-72"
            onAssign={(participant) => actions.openAssign(participant, null)}
            unassignedTeam={unassignedTeam}
            onAssignTeam={actions.openTeam}
          />
          {hasRooms ? (
            <AssignmentRoomList
              search={search}
              onSearchChange={changeSearch}
              pages={pages}
              roomProps={roomProps}
            />
          ) : (
            <NoAssignmentRooms onAddRoom={onAddRoom} />
          )}
        </div>
        <RoomAssignmentDialogs
          term={term}
          rooms={data.rooms}
          actions={actions}
        />
      </div>
    </RoomDndLayer>
  )
}
