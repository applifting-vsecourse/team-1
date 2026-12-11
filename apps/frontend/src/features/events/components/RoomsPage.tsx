import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ChevronsDownUp, ChevronsUpDown, Plus } from "lucide-react"
import { flushSync } from "react-dom"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Seo } from "@/components/atoms/Seo"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionActions, sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { ViewToggleGroup, ViewToggleGroupItem } from "@/components/molecules/ViewToggleGroup"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { todayIsoInAppZone } from "@/lib/date-input"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"
import { roomCapacityIncreaseKey, type RoomCapacityIncrease } from "@/lib/room-capacity-increase"
import { termDatesLine } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import { roomAssignmentsQueryOptions } from "@/features/events/api/room-assignments"
import {
  roomModeSchema,
  roomsQueryOptions,
  type Room,
  type RoomMode,
} from "@/features/events/api/rooms"
import { BulkRoomsDialog } from "@/features/events/components/BulkRoomsDialog"
import { CopyRoomsDialog } from "@/features/events/components/CopyRoomsDialog"
import { DeleteRoomDialog } from "@/features/events/components/DeleteRoomDialog"
import { IndividualRequestsCard } from "@/features/events/components/IndividualRequestsCard"
import { NightlyOccupancyPanel } from "@/features/events/components/NightlyOccupancyPanel"
import type { RoomDraft } from "@/features/events/components/room-proposal"
import { RoomAssignmentsCard } from "@/features/events/components/RoomAssignmentsCard"
import { RoomDialog } from "@/features/events/components/RoomDialog"
import { RoomExtraBedsDialog } from "@/features/events/components/RoomExtraBedsDialog"
import { RoomModeDialog } from "@/features/events/components/RoomModeDialog"
import { RoomProposal } from "@/features/events/components/RoomProposal"
import { RoomRowMenu } from "@/features/events/components/RoomRowMenu"
import { RoomsOverview } from "@/features/events/components/RoomsOverview"
import { RoomsPublicationCard } from "@/features/events/components/RoomsPublicationCard"
import { RoomWishesOverview } from "@/features/events/components/RoomWishesOverview"
import type { RoomPaging } from "@/features/events/hooks/useRoomPaging"
import { roomsViews, type RoomsView } from "@/features/events/lib/rooms-search"

const VIEW_LABELS = {
  assignment: "roomOverview.viewAssignment",
  overview: "roomOverview.viewOverview",
  wishes: "roomOverview.viewWishes",
  requests: "roomOverview.viewRequests",
  nightly: "roomOverview.viewNightly",
} as const
const MOBILE_TOOLBAR_QUERY = "(width < 64rem)"
const assignmentMenuItemClassName = cn(sectionMenuItemClassName, "text-sm")

function subscribeToMobileToolbar(onChange: () => void) {
  const media = window.matchMedia?.(MOBILE_TOOLBAR_QUERY)
  media?.addEventListener("change", onChange)
  return () => media?.removeEventListener("change", onChange)
}

function isMobileToolbar() {
  return window.matchMedia?.(MOBILE_TOOLBAR_QUERY).matches ?? false
}

/** What the page needs to know about every active term; the route reads it from the occupancy. */
export type AccommodationTerm = {
  id: string
  name: string | null
  startsOn: string
  endsOn: string
  roomMode: RoomMode
  roomCount: number
  byGender: { FEMALE: { free: number }; MALE: { free: number } } | null
}

// Rooms of one term of an event under the event header: the term, its room mode and capacity metrics.
// The list of rooms is the room assignment (RoomAssignmentsCard); the room actions stay here.
// Figma v2: US-14 Ubytování · Pokoje podle pohlaví · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15577-2448 (mobile 15577-2548); společné pokoje 15434-1143 (mobile 15434-1235)
// Figma (Design system v2): #651 · Pokoje https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27282-155111 (mobile 27282-155650); Rozřazování 27282-156114 (mobile 27282-156378)
// Figma (Design system v2): #860 · Rozřazování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28030-38482
// Approved paging pattern: https://github.com/applifting-vsecourse/team-1/issues/728#issuecomment-7219623249
// Figma (Design system v2): #542 / Rozřazování · přepínač pohledů a tisk · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27272-118788 (mobile https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27272-118920)
// Figma (Design system v2): By night · desktop https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28064-31529
// 360 px https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28064-32181
// No ongoing or upcoming term · desktop https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28069-24483
// 360 px https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28069-25137
export function RoomsPage({
  eventId,
  termId,
  view = "assignment",
  terms,
  onSelectTerm,
  onSelectView = () => undefined,
  page,
  onPageChange,
}: {
  eventId: string
  termId?: string
  view?: RoomsView
  terms: AccommodationTerm[]
  onSelectTerm: (termId: string) => void
  onSelectView?: (view: RoomsView, termId?: string) => void
  /** Page of the rooms (0-based); without `onPageChange` each list keeps its own. */
  page?: number
  onPageChange?: RoomPaging["onPageChange"]
}) {
  const { t } = useTranslation("events")
  const client = useQueryClient()
  const roomMenuTrigger = useRef<HTMLButtonElement>(null)
  const hasMobileToolbar = useSyncExternalStore(subscribeToMobileToolbar, isMobileToolbar)
  const [, setPragueDay] = useState(todayIsoInAppZone)
  useEffect(() => {
    if (view !== "nightly") return
    const updateDay = () => setPragueDay(todayIsoInAppZone())
    // Align with minute boundaries so a report left open expires at Prague midnight.
    let timer: number
    const tick = () => {
      updateDay()
      timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000))
    }
    const beforePrint = () => flushSync(updateDay)
    tick()
    window.addEventListener("focus", updateDay)
    window.addEventListener("beforeprint", beforePrint)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("focus", updateDay)
      window.removeEventListener("beforeprint", beforePrint)
    }
  }, [view])
  const today = view === "nightly" ? todayIsoInAppZone() : ""
  const selectedTerm = terms.find((item) => item.id === termId) ?? terms[0]
  const selectableTerms = view === "nightly" ? terms.filter((item) => item.endsOn >= today) : terms
  const selected =
    view === "nightly"
      ? (selectableTerms.find((item) => item.id === termId) ?? selectableTerms[0])
      : selectedTerm
  const selectView = (next: RoomsView) => {
    if (view === "nightly" && selected && selected.id !== selectedTerm?.id) {
      onSelectView(next, selected.id)
    } else {
      onSelectView(next)
    }
  }
  const query = useQuery({
    ...roomsQueryOptions(eventId, selected?.id ?? ""),
    enabled: selected !== undefined && view !== "nightly",
  })
  const [editor, setEditor] = useState<Room | "new" | null>(null)
  const [deleting, setDeleting] = useState<Room | null>(null)
  const [extraBedsRoom, setExtraBedsRoom] = useState<Room | null>(null)
  const [pendingMode, setPendingMode] = useState<RoomMode | null>(null)
  const [isCopying, setIsCopying] = useState(false)
  const [isBulk, setIsBulk] = useState(false)
  const [proposal, setProposal] = useState<{ termId: string; draft: RoomDraft } | null>(null)
  const assignments = useQuery({
    ...roomAssignmentsQueryOptions(eventId, selected?.id ?? ""),
    enabled:
      selected !== undefined &&
      (view === "wishes" || (view === "assignment" && proposal?.termId !== selected.id)),
  })
  // Shared by the toolbar and room lists across pages; another term or view starts collapsed.
  const bedsKey = `${view}:${selected?.id}`
  const [beds, setBeds] = useState({ key: bedsKey, openIds: new Set<string>() })
  if (beds.key !== bedsKey) setBeds({ key: bedsKey, openIds: new Set() })
  const roomIds = query.data?.rooms.map((room) => room.id) ?? []
  const openNewRoom = () => {
    roomMenuTrigger.current = null
    setEditor("new")
  }
  const expandableRoomIds =
    view === "assignment"
      ? (assignments.data?.rooms.flatMap((room) => (room.participants.length ? [room.id] : [])) ??
        [])
      : roomIds
  const isAnyBedListOpen = expandableRoomIds.some((id) => beds.openIds.has(id))
  const canToggleBeds =
    (view === "assignment" || view === "overview") &&
    expandableRoomIds.length > 0 &&
    proposal?.termId !== selected?.id
  const toggleAllBeds = () =>
    setBeds({ key: bedsKey, openIds: new Set(isAnyBedListOpen ? [] : expandableRoomIds) })
  const toggleAllBedsLabel = t(
    isAnyBedListOpen ? "roomOverview.collapseAll" : "roomOverview.expandAll",
  )
  const toggleBeds = (roomId: string) =>
    setBeds(({ key, openIds }) => {
      const next = new Set(openIds)
      if (!next.delete(roomId)) next.add(roomId)
      return { key, openIds: next }
    })
  const paging = onPageChange && { page: page ?? 0, onPageChange }
  const refresh = async () => {
    if (selected) client.removeQueries({ queryKey: roomCapacityIncreaseKey(eventId, selected.id) })
    // The list, the event and everything loaded for it (rooms, capacity, occupancy).
    await client.invalidateQueries({ queryKey: eventKeys.all() })
  }
  const termSelect = selected && (
    <Select
      value={selected.id}
      onValueChange={(next) => {
        setProposal(null)
        onSelectTerm(next)
      }}
    >
      <ToolbarSelectTrigger
        label={t("rooms.termLabel")}
        className="print:hidden"
      />
      <SelectContent>
        {selectableTerms.map((item) => (
          <SelectItem
            key={item.id}
            value={item.id}
          >
            {termDatesLine(item)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
  // The view switcher and its actions sit above the term selector.
  const canPrint = selected !== undefined && view !== "requests"
  const canEditRooms = view === "assignment" && proposal?.termId !== selected?.id
  const canCopyRooms = canEditRooms && terms.length > 1
  const isPrintDisabled =
    (view !== "nightly" && roomIds.length === 0) || (view === "wishes" && !assignments.data)
  const toggleBedsAction = canToggleBeds ? (
    <Button
      variant="outline"
      size="lg"
      aria-expanded={isAnyBedListOpen}
      onClick={toggleAllBeds}
    >
      {isAnyBedListOpen ? <ChevronsDownUp aria-hidden /> : <ChevronsUpDown aria-hidden />}
      {toggleAllBedsLabel}
    </Button>
  ) : undefined
  const renderViewBar = (wishCount = 0) => (
    <div className="flex flex-col gap-3 print:hidden">
      <div
        className={cn(
          "flex flex-col gap-3 lg:flex-row lg:items-center",
          canEditRooms && "lg:flex-wrap",
        )}
      >
        <ViewToggleGroup
          isGrid
          aria-label={t("roomOverview.views")}
          value={view}
          onValueChange={(next) => {
            // Pressing the active view again must not leave the group empty.
            const selectedView = roomsViews.find((item) => item === next)
            if (selectedView) selectView(selectedView)
          }}
        >
          {roomsViews.map((item) => (
            <ViewToggleGroupItem
              key={item}
              value={item}
            >
              {t(VIEW_LABELS[item])}
              {item === "wishes" && wishCount > 0 ? (
                <Badge className="min-w-5 bg-brand-warm px-1 py-0 text-xs text-brand-warm-foreground tabular-nums">
                  <span aria-hidden>{wishCount}</span>
                  <span className="sr-only">
                    {t("roomWishes.showUnfulfilled", { count: wishCount })}
                  </span>
                </Badge>
              ) : null}
            </ViewToggleGroupItem>
          ))}
        </ViewToggleGroup>
        {/* Printing is for the room views; a printed list of requests is out of scope. */}
        {canPrint ? (
          <SectionActions
            hasDesktopMenu={canEditRooms}
            primary={
              canEditRooms ? (
                <Button
                  size="lg"
                  onClick={openNewRoom}
                >
                  <Plus
                    aria-hidden
                    className="max-lg:hidden"
                  />
                  {t("rooms.add")}
                </Button>
              ) : undefined
            }
            menu={
              canEditRooms ? (
                <>
                  {canToggleBeds && hasMobileToolbar ? (
                    <DropdownMenuItem
                      className={assignmentMenuItemClassName}
                      onSelect={toggleAllBeds}
                    >
                      {toggleAllBedsLabel}
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuItem
                    className={assignmentMenuItemClassName}
                    disabled={isPrintDisabled}
                    onSelect={() => window.print()}
                  >
                    {t("roomOverview.print")}
                  </DropdownMenuItem>
                  {canCopyRooms ? (
                    <DropdownMenuItem
                      className={assignmentMenuItemClassName}
                      onSelect={() => setIsCopying(true)}
                    >
                      {t("rooms.copy.open")}
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuItem
                    className={assignmentMenuItemClassName}
                    onSelect={() => setIsBulk(true)}
                  >
                    {t("rooms.bulk.open")}
                  </DropdownMenuItem>
                </>
              ) : undefined
            }
            secondary={
              canEditRooms ? (
                toggleBedsAction
              ) : (
                <>
                  {toggleBedsAction}
                  <Button
                    variant="outline"
                    size="lg"
                    disabled={isPrintDisabled}
                    onClick={() => window.print()}
                  >
                    {t("roomOverview.print")}
                  </Button>
                </>
              )
            }
          />
        ) : null}
      </div>
      {termSelect}
    </div>
  )
  if (view === "nightly") {
    return (
      <div className="flex flex-col gap-6">
        <Seo title={t("nightlyOccupancy.title")} />
        <SectionHeader
          isTitleHidden
          title={t("rooms.title")}
        />
        {renderViewBar()}
        {selected ? (
          <NightlyOccupancyPanel
            eventId={eventId}
            termId={selected.id}
            termLabel={termDatesLine(selected)}
            hasNights={selected.startsOn < selected.endsOn}
            onShowAssignment={() => selectView("assignment")}
          />
        ) : (
          <EmptyState
            className="px-6 pt-12 pb-6 lg:pt-29 print:hidden"
            title={t("nightlyOccupancy.noCurrentTerms")}
          />
        )}
      </div>
    )
  }
  if (!selected) {
    return (
      <div className="flex flex-col gap-6">
        <Seo title={t("rooms.title")} />
        <SectionHeader
          isTitleHidden
          title={t("rooms.title")}
        />
        <p className="text-sm text-muted-foreground">{t("rooms.noTerms")}</p>
      </div>
    )
  }
  const term = query.data
  const printView = term && (
    <RoomsOverview
      term={term}
      isPrintOnly
      onShowAssignment={() => onSelectView("assignment")}
    />
  )
  if (view === "wishes") {
    return (
      <div className="flex flex-col gap-6">
        <Seo title={t("roomWishes.title")} />
        <SectionHeader
          isTitleHidden
          title={t("rooms.title")}
        />
        <RoomWishesOverview
          eventId={eventId}
          termId={selected.id}
          renderToolbar={renderViewBar}
        />
        {query.isError ? (
          <ErrorState
            title={t("rooms.loadFailed")}
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : null}
        {assignments.data && roomIds.length > 0 ? printView : null}
      </div>
    )
  }
  if (view === "requests") {
    // The requests do not depend on the rooms: a failed rooms query must not hide them or the term switcher.
    return (
      <div className="flex flex-col gap-6">
        <Seo title={t("rooms.title")} />
        <SectionHeader
          isTitleHidden
          title={t("rooms.title")}
        />
        {renderViewBar()}
        <IndividualRequestsCard
          key={selected.id}
          eventId={eventId}
          termId={selected.id}
        />
      </div>
    )
  }
  if (!term) {
    return query.isError ? (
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
  }
  const previousIds = new Set(term.rooms.map((room) => room.id))
  const refreshedTerm = () => client.getQueryData(roomsQueryOptions(eventId, term.termId).queryKey)
  const isGendered = term.roomMode === "GENDERED"
  const roomActions = (roomId: string) => {
    const room = term.rooms.find((item) => item.id === roomId)
    if (!room) return null
    return (
      <RoomRowMenu
        name={room.name}
        onAction={(action, trigger) => {
          roomMenuTrigger.current = trigger
          if (action === "edit") setEditor(room)
          if (action === "extraBeds") setExtraBedsRoom(room)
          if (action === "delete") setDeleting(room)
        }}
      />
    )
  }
  const restoreRoomMenuFocus = (event: Event) => {
    const trigger = roomMenuTrigger.current
    if (!trigger?.isConnected) return
    event.preventDefault()
    if (!document.activeElement?.closest('[role="dialog"][data-state="open"]')) trigger.focus()
  }
  const metrics: { label: string; value: string | number; helper: string | null; free?: number }[] =
    isGendered
      ? [
          {
            label: t("rooms.femaleRooms"),
            value: t("rooms.beds", { count: term.capacity.FEMALE }),
            helper: t("rooms.roomCount", {
              count: term.rooms.filter((room) => room.gender === "FEMALE").length,
            }),
            free: term.capacity.FEMALE > 0 ? selected.byGender?.FEMALE.free : undefined,
          },
          {
            label: t("rooms.maleRooms"),
            value: t("rooms.beds", { count: term.capacity.MALE }),
            helper: t("rooms.roomCount", {
              count: term.rooms.filter((room) => room.gender === "MALE").length,
            }),
            free: term.capacity.MALE > 0 ? selected.byGender?.MALE.free : undefined,
          },
          {
            label: t("rooms.totalRooms"),
            value: term.rooms.length,
            helper:
              (term.capacity.individualBeds ?? 0) > 0
                ? t("rooms.individualBeds", { count: term.capacity.individualBeds })
                : null,
          },
        ]
      : [
          {
            label: t("rooms.totalCapacity"),
            value: t("rooms.beds", { count: term.capacity.total }),
            helper: t("rooms.roomCount", { count: term.rooms.length }),
          },
          {
            label: t("rooms.numberRooms"),
            value: term.rooms.length,
            helper: t("rooms.sharedRooms"),
          },
        ]
  return (
    <div className="flex flex-col gap-6">
      <Seo title={t("rooms.title")} />
      <SectionHeader
        isTitleHidden
        title={t("rooms.title")}
      />
      {query.isError ? (
        <ErrorState
          title={t("rooms.loadFailed")}
          error={query.error}
          onRetry={() => {
            void query.refetch()
          }}
        />
      ) : null}
      {renderViewBar()}
      {view === "assignment" ? printView : null}
      <RoomProposal
        key={term.termId}
        term={term}
        view={view}
        draft={proposal?.termId === term.termId ? proposal.draft : null}
        onDraftChange={(draft) =>
          setProposal((current) =>
            current === proposal ? (draft ? { termId: term.termId, draft } : null) : current,
          )
        }
      >
        {({ action, notices, draftView }) => (
          <>
            <RoomWishesOverview
              eventId={term.eventId}
              termId={term.termId}
              hasProposalAction={Boolean(action)}
            >
              {(wishesAction) => (
                <Card className="gap-3 p-4 print:hidden">
                  <h2 className="text-2xl font-semibold">{t("roomsPublication.title")}</h2>
                  <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap">
                    {action}
                    {wishesAction}
                  </div>
                  <RoomsPublicationCard
                    term={term}
                    onChanged={refresh}
                  />
                  {notices}
                </Card>
              )}
            </RoomWishesOverview>
            {view === "overview" ? (
              <RoomsOverview
                term={term}
                draftView={draftView}
                openRoomIds={beds.openIds}
                onToggleRoom={toggleBeds}
                paging={paging}
                onShowAssignment={() => onSelectView("assignment")}
                roomActions={roomActions}
              />
            ) : (
              <>
                <div className="flex flex-col gap-6">
                  <div className="flex flex-col gap-6 sm:max-w-md">
                    <div className="flex flex-col gap-2">
                      <Label htmlFor="room-mode">{t("rooms.mode")}</Label>
                      <Select
                        value={term.roomMode}
                        onValueChange={(value) => {
                          const targetMode = roomModeSchema.parse(value)
                          if (targetMode !== term.roomMode) setPendingMode(targetMode)
                        }}
                      >
                        <SelectTrigger
                          id="room-mode"
                          className="w-full bg-card"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="GENDERED">{t("rooms.genderedMode")}</SelectItem>
                          <SelectItem value="SHARED">{t("rooms.sharedMode")}</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">{t("rooms.modeHint")}</p>
                    </div>
                    {term.rooms.length === 0 && terms.length > 1 ? (
                      <Alert>
                        <AlertTitle>{t("rooms.unavailableTitle")}</AlertTitle>
                        <AlertDescription>{t("rooms.unavailableHint")}</AlertDescription>
                      </Alert>
                    ) : null}
                  </div>
                </div>
                {/* Metrics as in Platby (F7): one card with grey hairline cells. Below md each metric is a
                    row with the badge on the right, so „Capacity exhausted“ never overflows a narrow tile. */}
                <div
                  className={cn(
                    "grid divide-y divide-border rounded-lg border border-border-strong bg-card md:grid-cols-2 md:divide-x md:divide-y-0 nested:border-border",
                    isGendered && "md:grid-cols-3",
                  )}
                >
                  {metrics.map((metric) => (
                    <div
                      key={metric.label}
                      className="flex items-center justify-between gap-3 px-4 py-3 md:flex-col md:items-start md:justify-start md:gap-1 md:p-5"
                    >
                      <div className="flex min-w-0 flex-col gap-1">
                        <h3 className="text-sm text-muted-foreground">{metric.label}</h3>
                        <p className="text-2xl font-semibold tracking-tight">{metric.value}</p>
                        {metric.helper ? (
                          <p className="text-sm text-muted-foreground">{metric.helper}</p>
                        ) : null}
                      </div>
                      {metric.free !== undefined ? (
                        <Badge variant={metric.free <= 0 ? "secondary" : "success"}>
                          {t(metric.free <= 0 ? "rooms.exhausted" : "rooms.available")}
                        </Badge>
                      ) : null}
                    </div>
                  ))}
                </div>
              </>
            )}
            {view === "assignment" ? draftView : null}
            {view === "assignment" && !draftView ? (
              <Card>
                <CardHeader className="flex flex-col gap-3 max-sm:items-stretch sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                  <CardTitle>
                    <h3>{t("roomAssignments.cardTitle")}</h3>
                  </CardTitle>
                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                    <Button
                      asChild
                      variant="ghost"
                      size="lg"
                      className="text-link max-sm:w-full"
                    >
                      <Link
                        to={ROUTES.organizer.eventTerms}
                        params={{ eventId }}
                      >
                        {t("rooms.showTerms")}
                      </Link>
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="px-4 md:px-6">
                  <RoomAssignmentsCard
                    term={term}
                    openRoomIds={beds.openIds}
                    onToggleRoom={toggleBeds}
                    paging={paging}
                    onAddRoom={openNewRoom}
                    roomActions={roomActions}
                  />
                </CardContent>
              </Card>
            ) : null}
          </>
        )}
      </RoomProposal>
      {pendingMode ? (
        <RoomModeDialog
          term={term}
          targetMode={pendingMode}
          onClose={() => setPendingMode(null)}
          onSaved={refresh}
        />
      ) : null}
      {isCopying ? (
        <CopyRoomsDialog
          target={term}
          sourceTerms={terms.filter((item) => item.id !== selected.id)}
          onClose={() => setIsCopying(false)}
          onCopied={async (sourceNames) => {
            await refresh()
            const added = refreshedTerm()?.rooms.filter((room) => !previousIds.has(room.id)) ?? []
            const names = new Set(sourceNames)
            const isVerified =
              added.length === names.size && added.every((room) => names.has(room.name))
            notify.success(
              isVerified
                ? t("rooms.copy.doneCount", { count: added.length })
                : t("rooms.copy.done"),
            )
          }}
        />
      ) : null}
      {isBulk ? (
        <BulkRoomsDialog
          term={term}
          onClose={() => setIsBulk(false)}
          onSaved={refresh}
        />
      ) : null}
      {editor ? (
        <RoomDialog
          key={editor === "new" ? "new" : editor.id}
          term={term}
          room={editor === "new" ? undefined : editor}
          onClose={() => setEditor(null)}
          onCloseAutoFocus={restoreRoomMenuFocus}
          onSaved={async (addedName) => {
            await refresh()
            const current = refreshedTerm()
            const added = current?.rooms.find(
              (room) => room.name === addedName && !previousIds.has(room.id),
            )
            if (current?.roomMode !== "GENDERED" || !added?.gender) return
            // The banner shows the new room's beds and the capacity the server returned; nothing is derived here.
            client.setQueryData<RoomCapacityIncrease>(
              roomCapacityIncreaseKey(eventId, term.termId),
              {
                gender: added.gender,
                addedBeds: added.beds,
                capacity: current.capacity,
              },
            )
          }}
          onDelete={(room) => {
            setEditor(null)
            setDeleting(room)
          }}
        />
      ) : null}
      {extraBedsRoom ? (
        <RoomExtraBedsDialog
          key={extraBedsRoom.id}
          term={term}
          room={extraBedsRoom}
          onClose={() => setExtraBedsRoom(null)}
          onCloseAutoFocus={restoreRoomMenuFocus}
          onSaved={refresh}
        />
      ) : null}
      {deleting ? (
        <DeleteRoomDialog
          term={term}
          room={deleting}
          onClose={() => setDeleting(null)}
          onCloseAutoFocus={restoreRoomMenuFocus}
          onSaved={refresh}
        />
      ) : null}
    </div>
  )
}
