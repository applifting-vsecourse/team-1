import { useState, useSyncExternalStore } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { BedSingle, ChevronsDownUp, ChevronsUpDown, Pencil, Plus, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { HelpTooltipContent } from "@/components/atoms/HelpTooltipContent"
import { Seo } from "@/components/atoms/Seo"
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
import { Tooltip, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { notify } from "@/lib/notify"
import { roomCapacityIncreaseKey, type RoomCapacityIncrease } from "@/lib/room-capacity-increase"
import { termDatesLine } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import { eventKeys } from "@/features/events/api/events"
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

// Rooms of one term of an event under the event header: the term, its room mode, capacity metrics
// and the room table with edit / delete icon buttons in each row.
// Each room also shows its extra beds (přistýlky) and an icon button with a count badge that opens their dialog (US-80, #530).
// The list of rooms is the room assignment of US-35 (RoomAssignmentsCard); the room actions stay here.
// Figma v2: US-14 Ubytování · Pokoje podle pohlaví · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15577-2448 (mobile 15577-2548); společné pokoje 15434-1143 (mobile 15434-1235)
// Figma (Design system): #530 Ikona přistýlky · podle pohlaví · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=26056-112911 (mobile 26064-113690)
// Figma (Design system): #530 Ikona přistýlky · společné pokoje · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=26060-113154 (mobile 26064-114034)
// Figma (Design system): #530 Ikona přistýlky · tooltip a fokus · https://www.figma.com/design/P7CQo6rDSptsyLvCR55b8J/Design-system?node-id=26060-113550
// Figma (Design system v2): #651 · Pokoje https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27282-155111 (mobile 27282-155650); Rozřazování 27282-156114 (mobile 27282-156378)
// Figma (Design system v2): #860 · Rozřazování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28030-38482
// Approved paging pattern: https://github.com/applifting-vsecourse/team-1/issues/728#issuecomment-7219623249
// Figma (Design system v2): #542 / Rozřazování · přepínač pohledů a tisk · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27272-118788 (mobile https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27272-118920)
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
  onSelectView?: (view: RoomsView) => void
  /** Page of the rooms (0-based, #728); without `onPageChange` each list keeps its own. */
  page?: number
  onPageChange?: RoomPaging["onPageChange"]
}) {
  const { t } = useTranslation("events")
  const client = useQueryClient()
  const hasMobileToolbar = useSyncExternalStore(subscribeToMobileToolbar, isMobileToolbar)
  const selected = terms.find((item) => item.id === termId) ?? terms[0]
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
    await Promise.all([
      client.invalidateQueries({ queryKey: ["events", eventId] }),
      client.invalidateQueries({ queryKey: eventKeys.detail(eventId) }),
      client.invalidateQueries({ queryKey: eventKeys.all() }),
    ])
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
  const termSelect = (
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
        {terms.map((item) => (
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
  const canPrint = view !== "requests"
  const canEditRooms = view === "assignment" && proposal?.termId !== selected.id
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
      {view === "overview" &&
        (isAnyBedListOpen ? <ChevronsDownUp aria-hidden /> : <ChevronsUpDown aria-hidden />)}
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
            if (selectedView) onSelectView(selectedView)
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
        {/* Printing is for the room views; a printed list of requests is out of scope (#514). */}
        {canPrint ? (
          <SectionActions
            hasDesktopMenu={canEditRooms}
            primary={
              canEditRooms ? (
                <Button
                  size="lg"
                  onClick={() => setEditor("new")}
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
        <NightlyOccupancyPanel
          eventId={eventId}
          termId={selected.id}
          termLabel={termDatesLine(selected)}
          hasNights={selected.startsOn < selected.endsOn}
          onShowAssignment={() => onSelectView("assignment")}
        />
      </div>
    )
  }
  const term = query.data
  const openExtraBeds = (roomId: string) => {
    const room = term?.rooms.find((item) => item.id === roomId)
    if (room) setExtraBedsRoom(room)
  }
  const printView = term && (
    <RoomsOverview
      term={term}
      isPrintOnly
      onShowAssignment={() => onSelectView("assignment")}
      onEditExtraBeds={openExtraBeds}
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
  const extraBedsButton = (room: Room) => {
    const label = room.extraBeds
      ? t("rooms.extraBedsEditRoom", { count: room.extraBeds, name: room.name })
      : t("rooms.extraBedsAddRoom", { name: room.name })
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-lg"
            aria-label={label}
            onClick={() => setExtraBedsRoom(room)}
          >
            <BedSingle aria-hidden />
          </Button>
        </TooltipTrigger>
        <HelpTooltipContent>{label}</HelpTooltipContent>
      </Tooltip>
    )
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
            free: selected.byGender?.FEMALE.free,
          },
          {
            label: t("rooms.maleRooms"),
            value: t("rooms.beds", { count: term.capacity.MALE }),
            helper: t("rooms.roomCount", {
              count: term.rooms.filter((room) => room.gender === "MALE").length,
            }),
            free: selected.byGender?.MALE.free,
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
        draft={proposal?.termId === term.termId ? proposal.draft : null}
        onDraftChange={(draft) => setProposal(draft ? { termId: term.termId, draft } : null)}
      >
        {({ action, notices, draftView }) => (
          <>
            <RoomWishesOverview
              eventId={term.eventId}
              termId={term.termId}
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
                onEditExtraBeds={openExtraBeds}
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
                  <TooltipProvider>
                    <RoomAssignmentsCard
                      term={term}
                      openRoomIds={beds.openIds}
                      onToggleRoom={toggleBeds}
                      paging={paging}
                      onAddRoom={() => setEditor("new")}
                      roomActions={(roomId) => {
                        const room = term.rooms.find((item) => item.id === roomId)
                        if (!room) return null
                        return (
                          <>
                            {extraBedsButton(room)}
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-lg"
                                  aria-label={t("rooms.editRoom", { name: room.name })}
                                  onClick={() => setEditor(room)}
                                >
                                  <Pencil />
                                </Button>
                              </TooltipTrigger>
                              <HelpTooltipContent>{t("rooms.edit")}</HelpTooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-lg"
                                  aria-label={t("rooms.deleteRoom", { name: room.name })}
                                  onClick={() => setDeleting(room)}
                                >
                                  <Trash2 />
                                </Button>
                              </TooltipTrigger>
                              <HelpTooltipContent>{t("rooms.delete")}</HelpTooltipContent>
                            </Tooltip>
                          </>
                        )
                      }}
                    />
                  </TooltipProvider>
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
          onSaved={refresh}
        />
      ) : null}
      {deleting ? (
        <DeleteRoomDialog
          term={term}
          room={deleting}
          onClose={() => setDeleting(null)}
          onSaved={refresh}
        />
      ) : null}
    </div>
  )
}
