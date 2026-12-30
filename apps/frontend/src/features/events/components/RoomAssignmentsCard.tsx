import { useEffect, useRef, useState, type ReactNode } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useNavigate, useSearch } from "@tanstack/react-router"
import { Search, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Pagination } from "@/components/molecules/Pagination"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { eventKeys } from "@/lib/queryKeys"

import {
  roomAssignmentsQueryOptions,
  setTeamBed,
  type AssignmentParticipant,
  type AssignmentRoom,
  type AssignmentTeamMember,
  type RoomWarning,
} from "@/features/events/api/room-assignments"
import { RoomCard, RoomTableRow } from "@/features/events/components/AssignmentParts"
import { useRoomAssignmentActions } from "@/features/events/components/RoomAssignmentActions"
import { RoomDndLayer, useRoomDnd } from "@/features/events/components/RoomDnd"
import { RoomWarningsSummary, warningsOfRoom } from "@/features/events/components/RoomWarnings"
import { TeamAssignDialog } from "@/features/events/components/TeamAssignDialog"
import { CountBadge, UnassignedPanel } from "@/features/events/components/UnassignedPanel"
import { useRoomPaging, type RoomPaging } from "@/features/events/hooks/useRoomPaging"

type Term = { eventId: string; termId: string; startsOn: string; endsOn: string }

/** True while the element is scrolled out of the viewport; where unsupported the bar stays hidden. */
function useScrolledOut(element: HTMLElement | null): boolean {
  const [isOut, setIsOut] = useState(false)
  useEffect(() => {
    if (!element || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(([entry]) =>
      setIsOut(entry ? !entry.isIntersecting && entry.boundingClientRect.bottom <= 0 : false),
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [element])
  return isOut
}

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
  const client = useQueryClient()
  const query = useQuery(roomAssignmentsQueryOptions(term.eventId, term.termId))
  const [placement, setPlacement] = useState<{ roomId: string; termId: string; sequence: number }>()
  const [teamDialog, setTeamDialog] = useState<{
    member: AssignmentTeamMember
    roomId: string | null
  } | null>(null)
  const removeTeam = useMutation({
    networkMode: "always",
    mutationFn: ({
      member,
      confirmedRoomIds,
    }: {
      member: AssignmentTeamMember
      confirmedRoomIds: string[]
    }) =>
      setTeamBed(term.eventId, term.termId, member.teamMemberTermId, null, false, confirmedRoomIds),
    onSuccess: () => client.invalidateQueries({ queryKey: eventKeys.detail(term.eventId) }),
  })
  const actions = useRoomAssignmentActions(term, (room) =>
    setPlacement((previous) => ({
      roomId: room.id,
      termId: term.termId,
      sequence: (previous?.sequence ?? 0) + 1,
    })),
  )
  const { roomQ: search = "" } = useSearch({ strict: false })
  const navigate = useNavigate()
  // The panel renders only once the data is there, so it is tracked as state, not as a ref object.
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)
  const isPanelScrolledOut = useScrolledOut(panel)
  const dnd = useRoomDnd(actions, query.data)
  const data = query.data
  const listRef = useRef<HTMLDivElement>(null)
  const matchingRooms = (data?.rooms ?? []).filter((room) =>
    room.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  )
  // Pages are for the screen only: this view prints the sheet RoomsPage renders (RoomsOverview with
  // isPrintOnly), which has every room.
  const pages = useRoomPaging({
    rooms: matchingRooms,
    total: query.isFetching ? undefined : data?.rooms.length,
    paging,
    resetKey: search,
  })
  const changeSearch = (next: string) => {
    void navigate({
      to: ".",
      resetScroll: false,
      search: (previous) => ({ ...previous, roomQ: next || undefined, page: undefined }),
      replace: true,
    })
  }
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
  const regularRooms = data.rooms.filter((room) => !room.individual)
  const isNobodyAssigned = data.rooms.every(
    (room) => room.participants.length === 0 && (room.team ?? []).length === 0,
  )
  const unassignedTeam = data.unassignedTeam ?? []
  const unassigned = data.unassigned
  const unassignedCount = unassigned.length + unassignedTeam.length
  const isAllDone = unassignedCount === 0 && !isNobodyAssigned
  const unassignedTitle = t(
    unassignedTeam.length > 0
      ? "roomAssignments.unassignedPeopleTitle"
      : "roomAssignments.unassignedTitle",
  )

  const roomProps = (room: AssignmentRoom) => ({
    room,
    term,
    isParticipantsOpen: openRoomIds.has(room.id),
    onToggleParticipants: () => onToggleRoom(room.id),
    placementSequence:
      placement?.roomId === room.id && placement.termId === term.termId
        ? placement.sequence
        : undefined,
    isEligible: dnd.isEligible(room),
    warnings: warningsOfRoom(data.warnings, room.id),
    onAcknowledge: (warning: RoomWarning, target: AssignmentRoom) =>
      actions.acknowledge(warning, target),
    isDragActive: dnd.dragged !== null,
    actions: roomActions(room.id),
    onMoveParticipant: (participant: AssignmentParticipant) =>
      actions.openAssign(participant, room.id),
    onRemoveParticipant: (participant: AssignmentParticipant) =>
      actions.removeFromRoom(participant, room),
    onToggleLock: (participant: AssignmentParticipant) => actions.toggleLock(participant, room),
    onMoveTeam: (member: AssignmentTeamMember) => setTeamDialog({ member, roomId: room.id }),
    onRemoveTeam: (member: AssignmentTeamMember) =>
      actions.confirmRoomChange(
        { rooms: [room], name: member.name, kind: "remove" },
        (confirmedRoomIds) =>
          removeTeam.mutate(
            { member, confirmedRoomIds },
            {
              onError: (error) => {
                actions.notifyFailure(error)
                void actions.refresh()
              },
            },
          ),
      ),
  })

  const roomsEmpty = (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-border-strong p-10 text-center nested:border-border">
      <EmptyState message={t("rooms.empty")} />
      <Button
        size="lg"
        onClick={(event) => onAddRoom(event.currentTarget)}
      >
        {t("rooms.add")}
      </Button>
    </div>
  )

  return (
    <RoomDndLayer dnd={dnd}>
      <div className="flex flex-col gap-4">
        <RoomWarningsSummary
          data={data}
          isSharedMode={
            // Individual rooms have no gender in either mode; with only those the mode is not shared.
            regularRooms.length > 0 && regularRooms.every((room) => room.gender === null)
          }
        />
        {/* On a phone the count of the unassigned stays under the top bar while the rooms scroll. */}
        {isPanelScrolledOut ? (
          <div
            role="status"
            aria-label={unassignedTitle}
            className="sticky top-29 z-10 -mx-4 flex items-center gap-2 border-b border-border bg-card px-4 py-2.5 lg:top-0 xl:hidden"
          >
            <span className="flex-1 text-sm font-medium">{unassignedTitle}</span>
            <CountBadge
              count={unassignedCount}
              isAllDone={isAllDone}
            />
          </div>
        ) : null}
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
          <UnassignedPanel
            eventId={term.eventId}
            panelRef={setPanel}
            unassigned={unassigned}
            isNobodyAssigned={isNobodyAssigned}
            hasRooms={hasRooms}
            isDragActive={dnd.dragged !== null && dnd.dragged.fromRoomId !== null}
            className="xl:sticky xl:top-20 xl:w-72"
            onAssign={(participant) => actions.openAssign(participant, null)}
            unassignedTeam={unassignedTeam}
            onAssignTeam={(member) => setTeamDialog({ member, roomId: null })}
          />
          <div
            ref={listRef}
            className="flex min-w-0 flex-1 scroll-mt-32 flex-col gap-3 md:scroll-mt-24"
          >
            {hasRooms ? (
              <>
                <div className="relative w-full lg:w-85">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
                    aria-hidden
                  />
                  <Input
                    type="search"
                    aria-label={t("roomAssignments.searchLabel")}
                    placeholder={t("roomAssignments.searchPlaceholder")}
                    className="h-12.5 px-control [&::-webkit-search-cancel-button]:hidden"
                    value={search}
                    onChange={(event) => changeSearch(event.target.value)}
                  />
                  {search && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute top-1/2 right-0 size-control -translate-y-1/2"
                      aria-label={t("roomAssignments.clearSearch")}
                      onClick={() => changeSearch("")}
                    >
                      <X aria-hidden />
                    </Button>
                  )}
                </div>
                {matchingRooms.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t("roomAssignments.noMatch")}</p>
                ) : null}
                <div className="hidden overflow-hidden rounded-lg border border-border-strong lg:block nested:border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="pl-4">{t("roomAssignments.roomColumn")}</TableHead>
                        <TableHead>{t("roomAssignments.participantsAndTeamColumn")}</TableHead>
                        <TableHead>{t("rooms.capacityColumn")}</TableHead>
                        <TableHead>{t("roomAssignments.occupancyColumn")}</TableHead>
                        <TableHead className="w-px pr-4">
                          <span className="sr-only">{t("rooms.actionsColumn")}</span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pages.pageItems.map((room) => (
                        <RoomTableRow
                          key={room.id}
                          {...roomProps(room)}
                        />
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <ul className="flex flex-col gap-3 lg:hidden">
                  {pages.pageItems.map((room) => (
                    <RoomCard
                      key={room.id}
                      {...roomProps(room)}
                    />
                  ))}
                </ul>
                <Pagination
                  isCompact
                  page={pages.page}
                  pageCount={pages.pageCount}
                  pageSize={pages.pageSize}
                  total={pages.total}
                  onPageChange={(next) => {
                    pages.setPage(next)
                    listRef.current?.scrollIntoView?.({ block: "start" })
                  }}
                />
              </>
            ) : (
              roomsEmpty
            )}
          </div>
        </div>
        {actions.dialogs(data.rooms)}
        {teamDialog ? (
          <TeamAssignDialog
            key={teamDialog.member.teamMemberTermId}
            eventId={term.eventId}
            termId={term.termId}
            member={teamDialog.member}
            currentRoomId={teamDialog.roomId}
            rooms={data.rooms}
            onClose={() => setTeamDialog(null)}
          />
        ) : null}
      </div>
    </RoomDndLayer>
  )
}
