import { useId, useRef, type ReactNode } from "react"
import { useDraggable, useDroppable } from "@dnd-kit/core"
import { useQuery } from "@tanstack/react-query"
import { ChevronDown, MoreHorizontal } from "lucide-react"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { OverCapacityTooltip } from "@/components/molecules/OverCapacityTooltip"
import { Pagination } from "@/components/molecules/Pagination"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { formatDate } from "@/lib/date"
import { termDatesLine } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import {
  roomAssignmentsQueryOptions,
  type AssignmentParticipant,
  type AssignmentRoom,
  type AssignmentTeamMember,
  type RoomWarning,
  type UnassignedParticipant,
} from "@/features/events/api/room-assignments"
import type { TermRooms } from "@/features/events/api/rooms"
import { BulkRoomDeleteDialog } from "@/features/events/components/BulkRoomDeleteDialog"
import { RoomApplicationName } from "@/features/events/components/RoomApplicationName"
import { RoomAssignmentDialogs } from "@/features/events/components/RoomAssignmentDialogs"
import { RoomDndLayer } from "@/features/events/components/RoomDndLayer/RoomDndLayer"
import { RoomDragHandle } from "@/features/events/components/RoomDragHandle"
import { RoomRequirementsWarning } from "@/features/events/components/RoomRequirementsWarning"
import {
  confirmedWithoutRoom,
  overviewBeds,
  overviewTotals,
  type OverviewBed,
} from "@/features/events/components/RoomsOverview/lib/room-overview"
import { RoomStatusIcon } from "@/features/events/components/RoomStatusIcon"
import { RoomWarningMark } from "@/features/events/components/RoomWarningMark"
import { RoomWarningStrip } from "@/features/events/components/RoomWarningStrip/RoomWarningStrip"
import { TeamBedRow } from "@/features/events/components/TeamBedRow"
import { UnassignedPanel } from "@/features/events/components/UnassignedPanel/UnassignedPanel"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"
import { useBulkRoomRemoval } from "@/features/events/hooks/useBulkRoomRemoval"
import { useRoomAssignmentActions } from "@/features/events/hooks/useRoomAssignmentActions"
import { useRoomDnd } from "@/features/events/hooks/useRoomDnd"
import { useRoomPaging, type RoomPaging } from "@/features/events/hooks/useRoomPaging"
import {
  focusHighlightedParticipant,
  participantHighlightClass,
} from "@/features/events/lib/participant-highlight"
import { occupiedBeds, participantName } from "@/features/events/lib/room-assignment-labels"
import type { DragData } from "@/features/events/lib/room-drag"
import { hasRoomRequirementsWarning, warningsOfRoom } from "@/features/events/lib/room-warnings"

import { RoomRemovalResult } from "./RoomRemovalResult"
import { RoomSelectionBar } from "./RoomSelectionBar"
import { RoomSelectionCheckbox } from "./RoomSelectionCheckbox"
import { SelectEmptyRooms } from "./SelectEmptyRooms"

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
  const { t } = useTranslation("events")
  const query = useQuery(roomAssignmentsQueryOptions(term.eventId, term.termId))
  const actions = useRoomAssignmentActions(term)
  const data = query.data
  const dnd = useRoomDnd(actions, data)
  const canEdit = !isPrintOnly && !isReadOnly
  const listRef = useRef<HTMLUListElement>(null)
  const deleteTrigger = useRef<HTMLButtonElement>(null)
  const canSelect = canEdit && Boolean(onRoomsDeleted)
  const bulk = useBulkRoomRemoval(term, data?.rooms ?? [], onRoomsDeleted)
  const pages = useRoomPaging({
    rooms: data?.rooms ?? [],
    total: query.isFetching ? undefined : data?.rooms.length,
    paging: isPrintOnly ? undefined : paging,
  })
  if (!data) {
    const state = query.isError ? (
      <ErrorState
        title={t("rooms.loadFailed")}
        error={query.error}
        onRetry={() => {
          void query.refetch()
        }}
      />
    ) : (
      <LoadingState />
    )
    return listHeader ? (
      <Card className="gap-0 pt-0 print:contents">
        {listHeader}
        {state}
      </Card>
    ) : (
      state
    )
  }
  const totals = overviewTotals(data.rooms)
  const extraBeds = data.rooms.reduce((sum, room) => sum + room.extraBeds, 0)
  const withoutRoom = confirmedWithoutRoom(data.unassigned)
  const hasRooms = data.rooms.length > 0
  const metrics = [
    { label: t("roomOverview.rooms"), value: totals.rooms, helper: null },
    {
      label: t("roomOverview.beds"),
      value: totals.beds,
      helper: extraBeds > 0 ? t("roomOverview.includingExtra", { count: extraBeds }) : null,
    },
    { label: t("roomOverview.occupied"), value: totals.occupied, helper: null },
    { label: t("roomOverview.free"), value: totals.free, helper: null },
  ]
  const printFacts = [
    {
      label: t("rooms.termLabel"),
      value: termDatesLine({ ...term, name: term.termName }),
      isWide: true,
    },
    { label: t("roomOverview.rooms"), value: totals.rooms, isWide: false },
    { label: t("roomOverview.beds"), value: totals.beds, isWide: false },
    { label: t("roomOverview.occupied"), value: totals.occupied, isWide: false },
    { label: t("roomOverview.free"), value: totals.free, isWide: false },
  ]

  const roomsOnScreen = new Set(pages.pageItems.map((room) => room.id))
  const isNobodyAssigned = data.rooms.every((room) => occupiedBeds(room) === 0)
  const emptyRoomClass = cn(
    "px-6 print:hidden",
    isInRoomList
      ? "border-t border-border"
      : "rounded-lg border border-border-strong nested:border-border",
  )
  const selectableOnPage = bulk.selectable.filter((room) => roomsOnScreen.has(room.id))
  const selectedOnPage = selectableOnPage.filter((room) => bulk.selectedIds.has(room.id)).length
  const skipped = new Set(bulk.result?.skipped.map((room) => room.id))
  const body = (
    <section
      className={cn("flex flex-col gap-6 print:text-black", isPrintOnly && "hidden print:flex")}
      data-print-area
    >
      <div className="hidden flex-col gap-3 print:flex">
        <div className="flex items-end justify-between gap-4 border-b-2 border-black pb-2">
          <div className="flex flex-col gap-1">
            <p className="text-xs tracking-wide uppercase">{t("roomOverview.viewOverview")}</p>
            <h2 className="text-xl font-semibold">{term.eventName}</h2>
          </div>
          <p className="text-xs">{t("roomOverview.printed", { date: formatDate(new Date()) })}</p>
        </div>
        <dl className="grid grid-cols-6 border border-black">
          {printFacts.map((fact) => (
            <div
              key={fact.label}
              className={cn(
                "flex flex-col gap-1 border-l border-black px-3 py-2 first:border-l-0",
                fact.isWide && "col-span-2",
              )}
            >
              <dt className="text-xs text-black/70">{fact.label}</dt>
              <dd className="text-sm font-semibold">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {hasRooms ? (
        <>
          {canSelect && bulk.selectable.length > 0 ? (
            <SelectEmptyRooms
              count={bulk.selectable.length}
              selectedCount={bulk.selected.length}
              onChange={(isChecked) => bulk.update(bulk.selectable, isChecked)}
            />
          ) : null}
          {isInRoomList ? null : (
            <dl className="grid grid-cols-2 gap-4 md:grid-cols-4 print:hidden">
              {metrics.map((metric) => (
                <Card
                  key={metric.label}
                  className="gap-1 px-4 py-4"
                >
                  <dt className="text-sm text-muted-foreground">{metric.label}</dt>
                  <dd className="text-2xl font-semibold tracking-tight">{metric.value}</dd>
                  {metric.helper ? (
                    <dd className="text-xs text-muted-foreground">{metric.helper}</dd>
                  ) : null}
                </Card>
              ))}
            </dl>
          )}
          {isInRoomList ? (
            <div
              className={cn(
                "hidden items-center gap-2 px-4 text-sm font-medium md:grid print:hidden",
                ROOM_COLUMNS,
              )}
            >
              <div className="flex items-center gap-3">
                {canSelect ? (
                  <SelectEmptyRooms
                    isPage
                    count={selectableOnPage.length}
                    selectedCount={selectedOnPage}
                    onChange={(isChecked) => bulk.update(selectableOnPage, isChecked)}
                  />
                ) : null}
                <span>{t("roomAssignments.roomColumn")}</span>
              </div>
              <span>{t("rooms.capacityColumn")}</span>
              <span>{t("roomAssignments.occupancyColumn")}</span>
            </div>
          ) : null}
          <ul
            ref={listRef}
            tabIndex={-1}
            className={cn(
              "scroll-mt-32 md:scroll-mt-24 print:block print:columns-2 print:gap-4",
              isInRoomList
                ? "divide-y divide-border border-y border-border print:divide-y-0 print:border-0"
                : "grid items-start gap-3 md:grid-cols-2",
            )}
          >
            {data.rooms.map((room) => (
              <li
                key={room.id}
                // A room that fits a page is never split; a longer one takes the whole width (a column spanner) and
                // is split between its chunks of beds (see RoomOverviewCard).
                className={cn(
                  isSplitOnPaper(room)
                    ? "print:mb-4 print:[column-span:all]"
                    : "print:mb-4 print:break-inside-avoid",
                  // Rooms of the other pages are only for the paper.
                  !roomsOnScreen.has(room.id) && "hidden print:block",
                )}
              >
                <RoomOverviewCard
                  room={room}
                  isCompact={isInRoomList}
                  controls={
                    isPrintOnly || !roomsOnScreen.has(room.id)
                      ? undefined
                      : {
                          term,
                          selection: canSelect
                            ? {
                                isSelected: bulk.selectedIds.has(room.id),
                                isSkipped: skipped.has(room.id),
                                onChange: (isChecked: boolean) => bulk.update([room], isChecked),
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
                        }
                  }
                />
              </li>
            ))}
          </ul>
          {isPrintOnly || pages.pageCount <= 1 ? null : (
            <div className="print:hidden">
              <Pagination
                // Compact: on a phone three page numbers fit one row.
                isCompact
                isCentered
                page={pages.page}
                pageCount={pages.pageCount}
                pageSize={pages.pageSize}
                total={pages.total}
                onPageChange={(next) => {
                  pages.setPage(next)
                  listRef.current?.scrollIntoView?.({ block: "start" })
                }}
              />
            </div>
          )}
        </>
      ) : isReadOnly ? (
        <EmptyState
          className={emptyRoomClass}
          message={t("rooms.empty")}
        />
      ) : (
        <div className={emptyRoomClass}>
          <EmptyState
            message={t("rooms.empty")}
            action={
              <Button
                size="lg"
                onClick={(event) => onAddRoom?.(event.currentTarget)}
              >
                {t("rooms.add")}
              </Button>
            }
          />
        </div>
      )}
      {isPrintOnly ||
      (!hasRooms &&
        data.unassigned.length === 0 &&
        !(canEdit && data.unassignedTeam?.length)) ? null : (
        <UnassignedPanel
          eventId={term.eventId}
          className={cn("print:hidden", isInRoomList && "rounded-none border-x-0 border-b-0")}
          highlightedParticipant={highlightedParticipant}
          isFullWidth
          unassigned={data.unassigned}
          unassignedTeam={canEdit ? data.unassignedTeam : undefined}
          onAssignTeam={canEdit ? actions.openTeam : undefined}
          isNobodyAssigned={isNobodyAssigned}
          hasRooms={hasRooms}
          isDragActive={dnd.dragged !== null && dnd.dragged.fromRoomId !== null}
          onAssign={canEdit ? (person) => actions.openAssign(person, null) : undefined}
        />
      )}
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
  const interactiveBody = canEdit ? <RoomDndLayer dnd={dnd}>{body}</RoomDndLayer> : body
  if (!listHeader) return interactiveBody
  return (
    <div className="flex flex-col gap-6 print:contents">
      {canSelect && bulk.result ? (
        <RoomRemovalResult
          result={bulk.result}
          onClose={bulk.dismissResult}
        />
      ) : null}
      {canSelect && bulk.selected.length > 0 ? (
        <RoomSelectionBar
          count={bulk.selected.length}
          emptyCount={bulk.selectable.length}
          otherPageCount={bulk.selected.length - selectedOnPage}
          deleteTrigger={deleteTrigger}
          onSelectAll={() => bulk.update(bulk.selectable, true)}
          onClear={bulk.clear}
          onDelete={bulk.open}
        />
      ) : null}
      <Card className="gap-0 pt-0 print:contents">
        {listHeader}
        {interactiveBody}
      </Card>
      {canSelect && bulk.confirmation ? (
        <BulkRoomDeleteDialog
          term={term}
          rooms={bulk.confirmation}
          onConfirm={bulk.confirm}
          onClose={bulk.close}
          isPending={bulk.isPending}
          error={bulk.error}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            const target = deleteTrigger.current ?? listRef.current
            target?.focus({ preventScroll: true })
          }}
        />
      ) : null}
    </div>
  )
}

/**
 * Beds of one room that stay together on paper. A room has at most this many beds in one piece, so
 * the piece (header and rows) fits an A4 page; a bigger room is printed in several pieces, each
 * with a repeated header, instead of letting the browser cut it through a row.
 */
const PRINT_CHUNK_BEDS = 20

const isSplitOnPaper = (room: AssignmentRoom) => overviewBeds(room).length > PRINT_CHUNK_BEDS

function chunkBeds(beds: OverviewBed[]): OverviewBed[][] {
  const chunks: OverviewBed[][] = []
  for (let i = 0; i < beds.length; i += PRINT_CHUNK_BEDS) {
    chunks.push(beds.slice(i, i + PRINT_CHUNK_BEDS))
  }
  return chunks.length > 0 ? chunks : [[]]
}

/** A room like in the room assignment: name and gender, occupancy with a bar, extra beds, people. */
type RoomControls = {
  canEdit: boolean
  /** Something is being dragged and this room can take them. */
  isEligible: boolean
  isDragActive: boolean
  highlightedParticipant?: string
  selection?: { isSelected: boolean; isSkipped: boolean; onChange: (isChecked: boolean) => void }
  isBedListOpen: boolean
  onToggleBedList: () => void
  term: { eventId: string; termId: string }
  warnings: RoomWarning[]
  onAcknowledge: (warning: RoomWarning, room: AssignmentRoom) => void
  actions: ReactNode
  onMoveTeam: (member: AssignmentTeamMember) => void
  onRemoveTeam: (member: AssignmentTeamMember) => void
  onMove: (participant: AssignmentParticipant) => void
  onRemove: (participant: AssignmentParticipant) => void
  onToggleLock: (participant: AssignmentParticipant) => void
}

const ROOM_COLUMNS = "md:grid-cols-[minmax(0,1fr)_8rem_8rem_3rem]"

function RoomOverviewCard({
  room,
  controls,
  isCompact,
}: {
  room: AssignmentRoom
  controls?: RoomControls
  isCompact?: boolean
}) {
  const { t } = useTranslation("events")
  const { roomGenderLabel, freeBedsLabel, roomCapacityLabel } = useAssignmentLabels()
  const count = occupiedBeds(room)
  const isFull = count >= room.beds
  const isOvercrowded =
    controls?.warnings.some((warning) => warning.kind === "OVERCROWDED" && !warning.acknowledged) ??
    false
  const share = Math.min(100, Math.round((count / Math.max(1, room.beds)) * 100))
  const beds = overviewBeds(room)
  const chunks = chunkBeds(beds)
  const first = beds[0]
  let summary = t("roomOverview.freeBedsSummary", { count: room.beds })
  if (first?.kind === "taken" || first?.kind === "team") {
    const name = first.kind === "taken" ? participantName(first.participant) : first.member.name
    summary = count > 1 ? t("roomAssignments.listPreview", { first: name, count: count - 1 }) : name
  }
  const bedsId = useId()
  const isBedListOpen = controls?.isBedListOpen ?? false
  const selection = controls?.selection
  return (
    <RoomShell
      roomId={room.id}
      controls={controls}
      className={cn(
        "flex flex-col overflow-hidden bg-card print:block print:h-auto print:overflow-visible print:rounded-none print:border-0",
        !isCompact && "rounded-xl border border-border",
        selection &&
          (selection.isSelected || selection.isSkipped) &&
          "bg-accent print:bg-transparent",
      )}
    >
      {chunks.map((chunk, chunkIndex) => (
        // On screen the pieces are invisible wrappers (`contents`); on paper each is a bordered
        // block that stays on one page, so a header is never left alone at the bottom of a page.
        <div
          key={chunkIndex}
          className={cn(
            "contents print:block print:break-inside-avoid print:border print:border-black",
            chunkIndex > 0 && "print:-mt-px",
          )}
        >
          {chunkIndex === 0 ? (
            <div
              className={cn(
                "flex flex-col gap-2 p-3 print:flex-row print:items-center print:justify-between print:gap-3 print:px-2 print:py-2",
                isCompact && "grid grid-cols-[minmax(0,1fr)_auto] items-center px-4 print:flex",
                isCompact && ROOM_COLUMNS,
              )}
            >
              <div className="flex min-w-0 items-center gap-2 md:gap-3">
                {selection ? (
                  <span className="shrink-0 print:hidden">
                    <RoomSelectionCheckbox
                      name={room.name}
                      isOccupied={count > 0}
                      isSelected={selection.isSelected}
                      onChange={selection.onChange}
                    />
                  </span>
                ) : null}
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <h3 className="font-semibold wrap-anywhere">{room.name}</h3>
                  <Badge
                    variant="secondary"
                    className="print:border-0 print:bg-transparent print:p-0 print:font-normal print:text-black/70 print:lowercase"
                  >
                    {room.individual
                      ? t("rooms.individual")
                      : room.gender
                        ? roomGenderLabel(room.gender)
                        : t("roomOverview.mixed")}
                  </Badge>
                  {/* Figma: Pokoje · zamčený pokoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28222-26190 (mobile 28222-26313) */}
                  {room.isLocked && controls ? (
                    <RoomStatusIcon
                      kind="room"
                      name={room.name}
                    />
                  ) : null}
                  {controls?.warnings
                    .filter((warning) => warning.acknowledged)
                    .map((warning) => (
                      <RoomWarningMark
                        key={warning.kind}
                        warning={warning}
                      />
                    ))}
                </div>
                {isCompact ? null : controls?.actions}
              </div>
              {controls ? (
                <span
                  className={cn(
                    "text-sm print:hidden",
                    isCompact && "col-start-1 row-start-2 md:col-start-2 md:row-start-1",
                    selection && "max-md:pl-8",
                  )}
                >
                  {roomCapacityLabel(room)}
                </span>
              ) : null}
              <div
                className={cn(
                  "flex items-center gap-3",
                  isCompact && "col-start-1 row-start-3 md:col-start-3 md:row-start-1",
                  selection && "max-md:pl-8",
                )}
              >
                <span className="text-sm font-semibold whitespace-nowrap">
                  <span className={cn("font-normal print:hidden", isCompact && "md:sr-only")}>
                    {t("roomAssignments.occupancyColumn")}:{" "}
                  </span>
                  <span>
                    {count} / {room.beds}
                  </span>
                  {room.extraBeds > 0 ? (
                    <span className="hidden print:inline">
                      {" · "}
                      {t("roomOverview.printExtraBeds", { count: room.extraBeds })}
                    </span>
                  ) : null}
                </span>
                {isOvercrowded ? (
                  <span className="-ml-2 print:hidden">
                    <OverCapacityTooltip excess={count - room.beds} />
                  </span>
                ) : null}
                {isCompact ? null : (
                  <div
                    role="presentation"
                    className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary print:hidden"
                  >
                    <div
                      className={cn(
                        "h-full rounded-full",
                        isOvercrowded ? "bg-destructive" : "bg-primary",
                      )}
                      style={{ width: `${share}%` }}
                    />
                  </div>
                )}
                {isCompact ? null : (
                  <Badge
                    variant={isFull ? "secondary" : "success"}
                    className="print:hidden"
                  >
                    {freeBedsLabel(room)}
                  </Badge>
                )}
              </div>
              {selection && count > 0 ? (
                <p className="col-span-2 pl-8 text-xs text-muted-foreground md:hidden print:hidden">
                  {t("rooms.bulkRemove.occupied")}
                </p>
              ) : null}
              {isCompact ? (
                <div className="col-start-2 row-start-1 md:col-start-4 print:hidden">
                  {controls?.actions}
                </div>
              ) : null}
            </div>
          ) : (
            // The header repeated on the next page of a room that is longer than one page.
            <div className="hidden items-center gap-2 px-2 py-2 print:flex">
              <h3 className="font-semibold break-words">
                {room.name} · {t("roomOverview.continued")}
              </h3>
              <span className="text-black/70 lowercase">
                {room.gender ? roomGenderLabel(room.gender) : t("roomOverview.mixed")}
              </span>
              <span className="ml-auto text-sm font-semibold whitespace-nowrap">
                {count} / {room.beds}
              </span>
            </div>
          )}
          {chunkIndex === 0 && controls ? (
            <Button
              variant="ghost"
              size="lg"
              className="mx-3 mb-1 h-auto min-h-control justify-between py-2 print:hidden"
              aria-label={t("roomAssignments.listLabel", {
                list: `${t("roomOverview.beds")} · ${room.name}`,
                summary,
              })}
              aria-expanded={isBedListOpen}
              aria-controls={chunks.map((_, index) => `${bedsId}-${index}`).join(" ")}
              data-beds-open={isBedListOpen}
              onClick={controls.onToggleBedList}
            >
              <span className="min-w-0 text-left wrap-anywhere whitespace-normal">{summary}</span>
              <ChevronDown
                aria-hidden
                className={cn("size-4", isBedListOpen && "rotate-180")}
              />
            </Button>
          ) : null}
          {chunkIndex === 0 && controls
            ? controls.warnings.map((warning) => (
                <div
                  key={`${warning.kind}-${warning.roomId}`}
                  className="print:hidden"
                >
                  <RoomWarningStrip
                    room={room}
                    warning={warning}
                    onAcknowledge={controls.canEdit ? controls.onAcknowledge : undefined}
                  />
                </div>
              ))
            : null}
          <ul
            id={`${bedsId}-${chunkIndex}`}
            className={cn(
              "flex-1 border-border print:border-t print:border-black",
              controls && !isBedListOpen && "hidden print:block",
              chunkIndex === 0 && "border-t",
              // Between the pieces of a room the rows keep their line on screen, but not on paper.
              chunkIndex < chunks.length - 1 && "[&>li:last-child]:border-b",
              "print:[&>li:last-child]:border-b-0",
            )}
          >
            {chunk.map((bed, index) => (
              <BedRow
                key={
                  bed.kind === "taken"
                    ? bed.participant.applicationTermId
                    : bed.kind === "team"
                      ? bed.member.teamMemberTermId
                      : `free-${chunkIndex}-${index}`
                }
                bed={bed}
                roomId={room.id}
                controls={controls}
              />
            ))}
          </ul>
          {controls && chunkIndex === chunks.length - 1 && hasRoomRequirementsWarning(room) ? (
            <div className="px-4 py-2 print:hidden">
              <RoomRequirementsWarning
                term={controls.term}
                room={room}
                canAcknowledge={controls.canEdit}
              />
            </div>
          ) : null}
        </div>
      ))}
    </RoomShell>
  )
}

function BedRow({
  bed,
  roomId,
  controls,
}: {
  bed: OverviewBed
  roomId: string
  controls?: RoomControls
}) {
  const { t } = useTranslation("events")
  const rowClass =
    "flex items-center gap-3 border-b border-border px-4 py-2.5 last:border-b-0 print:border-black/30 print:px-2"
  // Which bed is an extra one matters on paper only; on screen the room says how many it has.
  const extra = bed.isExtra ? (
    <span className="hidden shrink-0 text-xs text-black/70 lowercase print:inline">
      {t("roomOverview.extraBed")}
    </span>
  ) : null
  if (bed.kind === "free") {
    return (
      <li className={cn(rowClass, "bg-muted print:bg-transparent")}>
        <span
          aria-hidden
          className="size-3 shrink-0 rounded-full border border-dashed border-input print:hidden"
        />
        <span className="flex-1 text-muted-foreground print:flex-none print:text-xs print:text-black/70 print:lowercase">
          {t("roomOverview.freeBed")}
        </span>
        <span
          aria-hidden
          className="hidden h-4 flex-1 border-b border-black print:block"
        />
        {extra}
      </li>
    )
  }
  if (bed.kind === "team") {
    return (
      <TeamBedRow
        member={bed.member}
        roomId={roomId}
        rowClass={rowClass}
        extra={extra}
        actions={
          controls?.canEdit
            ? {
                onMove: () => controls.onMoveTeam(bed.member),
                onRemove: () => controls.onRemoveTeam(bed.member),
              }
            : undefined
        }
      />
    )
  }
  const { participant } = bed
  const isHighlighted = controls?.highlightedParticipant === participant.applicationTermId
  return (
    <li
      ref={isHighlighted ? focusHighlightedParticipant : undefined}
      tabIndex={isHighlighted ? -1 : undefined}
      data-participant-highlighted={isHighlighted || undefined}
      className={cn(rowClass, isHighlighted && participantHighlightClass)}
    >
      <span
        aria-hidden
        className="size-3 shrink-0 rounded-full bg-primary print:hidden"
      />
      <NameCell
        participant={participant}
        roomId={roomId}
        onMove={controls?.canEdit ? () => controls.onMove(participant) : undefined}
      >
        {controls ? (
          <RoomApplicationName
            eventId={controls.term.eventId}
            applicationId={participant.applicationId}
            name={participantName(participant)}
          />
        ) : (
          <span className="break-words">{participantName(participant)}</span>
        )}
        {participant.isLocked ? (
          <RoomStatusIcon
            kind="participant"
            name={participantName(participant)}
          />
        ) : null}
        {participant.status === "TO_EVALUATE" ? (
          <Badge
            variant="secondary"
            className="shrink-0 print:border print:border-black print:bg-transparent print:text-black"
          >
            {t("roomAssignments.statusToEvaluate")}
          </Badge>
        ) : null}
      </NameCell>
      <BirthYear year={participant.birthYear} />
      {extra}
      {controls?.canEdit ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-lg"
              className="-my-1.5 shrink-0 print:hidden"
              aria-label={t("roomAssignments.participantMenu", {
                name: participantName(participant),
              })}
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            collisionPadding={12}
            className="w-64 max-w-(--radix-dropdown-menu-content-available-width)"
          >
            <DropdownMenuLabel className="px-3 py-2 text-xs font-normal text-muted-foreground">
              <span className="line-clamp-2 wrap-anywhere">{participantName(participant)}</span>
            </DropdownMenuLabel>
            <DropdownMenuItem
              className="min-h-control px-3 whitespace-normal"
              onSelect={() => controls.onMove(participant)}
            >
              {t("roomAssignments.move")}
            </DropdownMenuItem>
            <DropdownMenuItem
              className="min-h-control px-3 whitespace-normal"
              onSelect={() => controls.onToggleLock(participant)}
            >
              {t(participant.isLocked ? "roomAssignmentLock.unlock" : "roomAssignmentLock.lock")}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              className="min-h-control px-3 whitespace-normal"
              onSelect={() => controls.onRemove(participant)}
            >
              {t("roomAssignments.remove")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </li>
  )
}

/** The confirmed people nobody has put in a room yet: name, gender and status, year of birth. */
function WithoutRoomCard({ people }: { people: UnassignedParticipant[] }) {
  const { t } = useTranslation("events")
  const { genderLabel, statusLabel } = useAssignmentLabels()
  return (
    <section className="hidden flex-col overflow-hidden rounded-xl border border-border bg-card print:flex print:break-inside-avoid print:overflow-visible print:rounded-none print:border-black">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3 print:border-black print:px-2">
        <h3 className="font-semibold">{t("roomOverview.unassignedTitle")}</h3>
        <Badge
          variant="secondary"
          className="print:hidden"
        >
          {people.length}
        </Badge>
        <span className="hidden font-semibold print:inline">· {people.length}</span>
      </div>
      <ul className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2 print:gap-2 print:p-2">
        {people.map((person) => (
          <li
            key={person.applicationTermId}
            className="flex items-start justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2.5 print:break-inside-avoid print:rounded-none print:border-black/30"
          >
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-medium break-words">{participantName(person)}</span>
              <span className="text-sm text-muted-foreground print:hidden">
                {genderLabel(person.gender)} · {statusLabel(person.status)}
              </span>
            </span>
            <BirthYear year={person.birthYear} />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** "nar. 2011" on screen, just the year on paper where the column makes the meaning clear. */
function BirthYear({ year }: { year: number }) {
  const { t } = useTranslation("events")
  return (
    <span className="shrink-0 text-sm text-muted-foreground print:text-black/70">
      <span className="print:hidden">{t("roomOverview.born", { year })}</span>
      <span className="hidden print:inline">{year}</span>
    </span>
  )
}

/** A room is a drop target while a person is dragged (a full one asks for an extra bed). */
function RoomShell({
  roomId,
  controls,
  className,
  children,
}: {
  roomId: string
  controls?: RoomControls
  className: string
  children: ReactNode
}) {
  return controls?.canEdit ? (
    <DropShell
      roomId={roomId}
      controls={controls}
      className={className}
    >
      {children}
    </DropShell>
  ) : (
    <div className={className}>{children}</div>
  )
}

function DropShell({
  roomId,
  controls,
  className,
  children,
}: {
  roomId: string
  controls: RoomControls
  className: string
  children: ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `room:${roomId}`, data: { roomId } })
  const isDropping = controls.isEligible && isOver
  return (
    <div
      ref={setNodeRef}
      className={cn(
        className,
        controls.isDragActive &&
          controls.isEligible &&
          (isDropping ? "bg-accent outline-2 -outline-offset-2 outline-ring" : "bg-muted"),
      )}
    >
      {children}
    </div>
  )
}

/** The participant cell surrounds the name with space for dragging to another room. */
function NameCell({
  participant,
  roomId,
  onMove,
  children,
}: {
  participant: AssignmentParticipant
  roomId: string
  onMove?: () => void
  children: ReactNode
}) {
  const className = "flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1"
  return onMove ? (
    <DraggableName
      participant={participant}
      roomId={roomId}
      className={className}
      onMove={onMove}
    >
      {children}
    </DraggableName>
  ) : (
    <span className={className}>{children}</span>
  )
}

function DraggableName({
  participant,
  roomId,
  className,
  onMove,
  children,
}: {
  participant: AssignmentParticipant
  roomId: string
  className: string
  onMove: () => void
  children: ReactNode
}) {
  const data: DragData = {
    applicationTermId: participant.applicationTermId,
    name: participantName(participant),
    fromRoomId: roomId,
  }
  const { attributes, listeners, setActivatorNodeRef, setNodeRef, isDragging } = useDraggable({
    id: `bed:${participant.applicationTermId}`,
    data,
  })
  return (
    <span
      ref={setNodeRef}
      className={cn(className, isDragging && "opacity-40")}
    >
      <RoomDragHandle
        attributes={attributes}
        listeners={listeners}
        setActivatorNodeRef={setActivatorNodeRef}
        name={data.name}
        onClick={onMove}
      />
      {children}
    </span>
  )
}
