import { useRef, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"

import { Card } from "@/components/ui/card"

import {
  roomAssignmentsQueryOptions,
  type AssignmentRoom,
} from "@/features/events/api/room-assignments"
import type { TermRooms } from "@/features/events/api/rooms"
import { useBulkRoomRemoval } from "@/features/events/components/RoomsOverview/hooks/useBulkRoomRemoval"
import { useRoomAssignmentActions } from "@/features/events/hooks/useRoomAssignmentActions"
import { useRoomDnd } from "@/features/events/hooks/useRoomDnd"
import { useRoomPaging, type RoomPaging } from "@/features/events/hooks/useRoomPaging"
import { warningsOfRoom } from "@/features/events/lib/room-warnings"

import { BulkRoomRemoval } from "./BulkRoomRemoval"
import { OverviewPending } from "./OverviewPending"
import { OverviewSheet } from "./OverviewSheet"
import type { RoomControls } from "./types"

// Pokoje (dříve Přehled ubytování): who sleeps where in one term, printable on A4: the rooms as cards
// like in the room assignment (name, gender, occupancy bar, extra beds) with their beds (people with
// the year of birth, free beds), and the confirmed people still without a room. The view is
// controlled too: extra beds, move / remove from a room, assigning a person without a room and the
// room warnings use the same dialogs and mutations as the assignment (useRoomAssignmentActions).
// Individual accommodation is deliberately not read here (D-161). All controls are print:hidden.
// Figma (Design system v2): #542 / Pokoje · výchozí s ovládáním · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27273-3956 (mobile https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27273-4515)
// Figma (Design system v2): #542 / Pokoje · nabídka účastníka v pokoji · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27273-5152 (mobile https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27273-5584)
// Figma (Design system v2): #632 · kapacita a akce řádku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-180998 (360 px: 27782-181211)
// Figma (Design system v2): Pokoje · zvýrazněný účastník · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28227-47184 (360 px: 28227-47438)
// Figma (Design system v2): Ubytování · Pokoje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28222-24289 (360 px: 28222-24661)
export function RoomsOverview({
  term,
  onAddRoom,
  roomActions,
  isPrintOnly = false,
  isInRoomList = false,
  openRoomIds,
  onToggleRoom,
  paging,
  highlightedParticipant,
  isReadOnly = false,
  listHeader,
  onRoomsDeleted,
}: {
  term: TermRooms
  /** From a term without rooms; the print-only sheet has no controls. */
  onAddRoom?: (trigger: HTMLButtonElement) => void
  /** Room settings actions, owned by the rooms page. */
  roomActions?: (roomId: string) => ReactNode
  /** The sheet for the print button of the other view: invisible on screen, no controls. */
  isPrintOnly?: boolean
  isInRoomList?: boolean
  /** Rooms with their beds listed on screen. */
  openRoomIds?: ReadonlySet<string>
  onToggleRoom?: (roomId: string) => void
  /** The page on screen; the paper always has every room. */
  paging?: RoomPaging
  highlightedParticipant?: string
  isReadOnly?: boolean
  listHeader?: ReactNode
  onRoomsDeleted?: () => Promise<void>
}) {
  const query = useQuery(roomAssignmentsQueryOptions(term.eventId, term.termId))
  const actions = useRoomAssignmentActions(term)
  const data = query.data
  const dnd = useRoomDnd(actions, data)
  const canEdit = !isPrintOnly && !isReadOnly
  const listRef = useRef<HTMLUListElement>(null)
  const canSelect = canEdit && Boolean(onRoomsDeleted)
  const bulk = useBulkRoomRemoval(term, data?.rooms ?? [], onRoomsDeleted)
  const pages = useRoomPaging({
    rooms: data?.rooms ?? [],
    total: query.isFetching ? undefined : data?.rooms.length,
    paging: isPrintOnly ? undefined : paging,
  })
  if (!data) {
    return (
      <OverviewPending
        error={query.error}
        onRetry={() => void query.refetch()}
        listHeader={listHeader}
      />
    )
  }
  const skipped = new Set(bulk.result?.skipped.map((room) => room.id))
  const controlsOf = (room: AssignmentRoom): RoomControls => ({
    term,
    selection: canSelect
      ? {
          isSelected: bulk.selectedIds.has(room.id),
          isSkipped: skipped.has(room.id),
          onChange: (isChecked) => bulk.update([room], isChecked),
        }
      : undefined,
    highlightedParticipant,
    canEdit,
    isEligible: dnd.isEligible(room),
    isDragActive: dnd.dragged !== null,
    isBedListOpen: openRoomIds?.has(room.id) ?? false,
    onToggleBedList: () => onToggleRoom?.(room.id),
    warnings: warningsOfRoom(data.warnings, room.id),
    onAcknowledge: actions.acknowledge,
    actions: canEdit ? roomActions?.(room.id) : null,
    onMoveTeam: (member) => actions.openTeam(member, room.id),
    onRemoveTeam: (member) => actions.changeTeamBed(member, room),
    onMove: (participant) => actions.openAssign(participant, room.id),
    onRemove: (participant) => actions.removeFromRoom(participant, room),
    onToggleLock: (participant) => actions.toggleLock(participant, room),
  })
  const sheet = {
    term,
    data,
    actions,
    dnd,
    pages,
    selection: canSelect ? bulk : undefined,
    listRef,
    controlsOf,
    canEdit,
    isPrintOnly,
    isInRoomList,
    isReadOnly,
    highlightedParticipant,
    onAddRoom,
  }
  if (!listHeader) return <OverviewSheet {...sheet} />
  return (
    <div className="flex flex-col gap-6 print:contents">
      <BulkRoomRemoval
        term={term}
        bulk={canSelect ? bulk : undefined}
        selectedOnPageCount={pages.pageItems.filter((room) => bulk.selectedIds.has(room.id)).length}
        listRef={listRef}
      >
        <Card className="gap-0 pt-0 print:contents">
          {listHeader}
          <OverviewSheet {...sheet} />
        </Card>
      </BulkRoomRemoval>
    </div>
  )
}
