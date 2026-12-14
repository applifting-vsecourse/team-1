import { useEffect, useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { flushSync } from "react-dom"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent } from "@/components/ui/card"
import { PAGE_SIZE } from "@/hooks/usePagination"
import { todayIsoInAppZone } from "@/lib/date-input"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"
import { roomCapacityIncreaseKey, type RoomCapacityIncrease } from "@/lib/room-capacity-increase"
import { termDatesLine } from "@/lib/term-label"

import { roomAssignmentsQueryOptions } from "@/features/events/api/room-assignments"
import { roomsQueryOptions, type Room, type RoomMode } from "@/features/events/api/rooms"
import { CopyRoomsDialog } from "@/features/events/components/CopyRoomsDialog"
import { DeleteRoomDialog } from "@/features/events/components/DeleteRoomDialog"
import { IndividualRequestsCard } from "@/features/events/components/IndividualRequestsCard"
import { NightlyOccupancyPanel } from "@/features/events/components/NightlyOccupancyPanel"
import type { RoomDraft } from "@/features/events/components/room-proposal"
import { RoomAssignmentsCard } from "@/features/events/components/RoomAssignmentsCard"
import { RoomDialog } from "@/features/events/components/RoomDialog"
import { RoomDistributionCard } from "@/features/events/components/RoomDistributionCard"
import { RoomExtraBedsDialog } from "@/features/events/components/RoomExtraBedsDialog"
import { RoomListHeader } from "@/features/events/components/RoomListHeader"
import { RoomModeDialog } from "@/features/events/components/RoomModeDialog"
import { RoomProposal } from "@/features/events/components/RoomProposal"
import { RoomRowMenu } from "@/features/events/components/RoomRowMenu"
import { RoomsOverview } from "@/features/events/components/RoomsOverview"
import { RoomsPublicationCard } from "@/features/events/components/RoomsPublicationCard"
import { RoomWishesOverview } from "@/features/events/components/RoomWishesOverview"
import type { RoomPaging } from "@/features/events/hooks/useRoomPaging"
import type { RoomsView } from "@/features/events/lib/rooms-search"

import { RoomsPageLayout } from "./RoomsPageLayout"
import type { RoomsViewToolbarProps } from "./RoomsViewToolbar"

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
// Figma: Rozřazování · karta Rozdělení do pokojů, štítek Individuální · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-4837 (360 px: 28352-5214)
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
  onSelectView?: (view: RoomsView, termId?: string, page?: number) => void
  /** Page of the rooms (0-based); without `onPageChange` each list keeps its own. */
  page?: number
  onPageChange?: RoomPaging["onPageChange"]
}) {
  const { t } = useTranslation("events")
  const client = useQueryClient()
  const roomMenuTrigger = useRef<HTMLButtonElement>(null)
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
  const scope = `${eventId}:${selected?.id}`
  const [selection, setSelection] = useState({ scope, view })
  const [highlightedParticipant, setHighlightedParticipant] = useState<string>()
  const [isInspectingSavedRooms, setIsInspectingSavedRooms] = useState(false)
  const [localOverviewPage, setLocalOverviewPage] = useState(0)
  if (selection.scope !== scope || selection.view !== view) {
    setSelection({ scope, view })
    if (selection.scope !== scope || view !== "overview") {
      setHighlightedParticipant(undefined)
      setIsInspectingSavedRooms(false)
      setLocalOverviewPage(0)
    }
  }
  useEffect(() => {
    if (!highlightedParticipant || view !== "overview") return
    const clearHighlight = () => setHighlightedParticipant(undefined)
    document.addEventListener("click", clearHighlight, true)
    return () => document.removeEventListener("click", clearHighlight, true)
  }, [highlightedParticipant, view])
  const selectView = (next: RoomsView) => {
    if (view === "nightly" && selected && selected.id !== selectedTerm?.id) {
      onSelectView(next, selected.id)
    } else {
      onSelectView(next)
    }
  }
  const query = useQuery({
    ...roomsQueryOptions(eventId, selected?.id ?? ""),
    enabled: selected !== undefined && view !== "nightly" && view !== "wishes",
  })
  const [editor, setEditor] = useState<Room | "new" | null>(null)
  const [deleting, setDeleting] = useState<Room | null>(null)
  const [extraBedsRoom, setExtraBedsRoom] = useState<Room | null>(null)
  const [pendingMode, setPendingMode] = useState<RoomMode | null>(null)
  const [isCopying, setIsCopying] = useState(false)
  const [proposal, setProposal] = useState<{ termId: string; draft: RoomDraft } | null>(null)
  const assignments = useQuery({
    ...roomAssignmentsQueryOptions(eventId, selected?.id ?? ""),
    enabled: selected !== undefined,
  })
  // Shared by the card header and room lists across pages; another term or view starts collapsed.
  const bedsKey = `${view}:${selected?.id}`
  const [beds, setBeds] = useState({ key: bedsKey, openIds: new Set<string>() })
  if (beds.key !== bedsKey && !(view === "requests" && highlightedParticipant)) {
    setBeds({ key: bedsKey, openIds: new Set() })
  }
  const roomIds = query.data?.rooms.map((room) => room.id) ?? []
  const openNewRoom = (trigger?: HTMLButtonElement) => {
    roomMenuTrigger.current = trigger ?? null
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
    (isInspectingSavedRooms || proposal?.termId !== selected?.id)
  const toggleAllBeds = () =>
    setBeds({ key: bedsKey, openIds: new Set(isAnyBedListOpen ? [] : expandableRoomIds) })
  const toggleBeds = (roomId: string) =>
    setBeds(({ key, openIds }) => {
      const next = new Set(openIds)
      if (!next.delete(roomId)) next.add(roomId)
      return { key, openIds: next }
    })
  const paging = onPageChange
    ? { page: page ?? 0, onPageChange }
    : view === "overview"
      ? { page: localOverviewPage, onPageChange: setLocalOverviewPage }
      : undefined
  const showParticipant = (id: string) => {
    const rooms = assignments.data?.rooms ?? []
    const roomIndex = rooms.findIndex((room) =>
      room.participants.some((participant) => participant.applicationTermId === id),
    )
    const roomId = rooms[roomIndex]?.id
    const targetPage = roomIndex < 0 ? 0 : Math.floor(roomIndex / PAGE_SIZE)
    setIsInspectingSavedRooms(proposal !== null && proposal.termId === selected?.id)
    setHighlightedParticipant(id)
    setLocalOverviewPage(targetPage)
    setBeds({
      key: `overview:${selected?.id}`,
      openIds: new Set(roomId ? [roomId] : []),
    })
    onSelectView("overview", selected?.id, targetPage)
  }
  const refresh = async () => {
    if (selected) client.removeQueries({ queryKey: roomCapacityIncreaseKey(eventId, selected.id) })
    // The list, the event and everything loaded for it (rooms, capacity, occupancy).
    await client.invalidateQueries({ queryKey: eventKeys.all() })
  }
  const wishCount = [
    ...(assignments.data?.rooms.flatMap((room) => room.participants) ?? []),
    ...(assignments.data?.unassigned ?? []),
  ]
    .flatMap((participant) => participant.wishes)
    .filter((wish) => wish.status !== "fulfilled").length
  const toolbar: RoomsViewToolbarProps | undefined =
    selected || view === "nightly"
      ? {
          view,
          onSelectView: selectView,
          selectedTermId: selected?.id,
          terms: selectableTerms,
          onSelectTerm: (next) => {
            setProposal(null)
            onSelectTerm(next)
          },
          wishCount,
          isPrintDisabled:
            selected && view !== "requests" && view !== "wishes"
              ? view !== "nightly" && roomIds.length === 0
              : undefined,
        }
      : undefined
  if (view === "nightly") {
    return (
      <RoomsPageLayout
        view={view}
        toolbar={toolbar}
      >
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
      </RoomsPageLayout>
    )
  }
  if (!selected) {
    return (
      <RoomsPageLayout
        view={view}
        toolbar={toolbar}
      >
        <p className="text-sm text-muted-foreground">{t("rooms.noTerms")}</p>
      </RoomsPageLayout>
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
  const loadError = query.isError
    ? { title: t("rooms.loadFailed"), error: query.error, onRetry: () => void query.refetch() }
    : undefined
  if (view === "wishes") {
    return (
      <RoomsPageLayout
        view={view}
        toolbar={toolbar}
      >
        <RoomWishesOverview
          eventId={eventId}
          termId={selected.id}
          isStandalone
        />
      </RoomsPageLayout>
    )
  }
  if (view === "requests") {
    return (
      <RoomsPageLayout
        view={view}
        toolbar={toolbar}
      >
        <IndividualRequestsCard
          key={selected.id}
          eventId={eventId}
          termId={selected.id}
          assignments={assignments}
          onShowParticipant={showParticipant}
        />
      </RoomsPageLayout>
    )
  }
  if (!term) {
    return (
      <RoomsPageLayout
        view={view}
        toolbar={toolbar}
      >
        {loadError ? <ErrorState {...loadError} /> : <LoadingState />}
      </RoomsPageLayout>
    )
  }
  const previousIds = new Set(term.rooms.map((room) => room.id))
  const refreshedTerm = () => client.getQueryData(roomsQueryOptions(eventId, term.termId).queryKey)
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
  return (
    <RoomsPageLayout
      view={view}
      toolbar={toolbar}
    >
      {loadError ? <ErrorState {...loadError} /> : null}
      {view === "assignment" || (proposal?.termId === term.termId && !isInspectingSavedRooms)
        ? printView
        : null}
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
            {isInspectingSavedRooms ? (
              <Alert className="print:hidden">
                <AlertTitle>{t("roomProposal.unsavedTitle")}</AlertTitle>
                <AlertDescription>{t("roomProposal.inspectSavedDescription")}</AlertDescription>
              </Alert>
            ) : (
              <RoomWishesOverview
                eventId={term.eventId}
                termId={term.termId}
              >
                {(wishesAction) => (
                  <RoomDistributionCard
                    actions={
                      <>
                        {action}
                        {wishesAction}
                      </>
                    }
                    publication={
                      <RoomsPublicationCard
                        term={term}
                        onChanged={refresh}
                      />
                    }
                    notices={notices}
                  />
                )}
              </RoomWishesOverview>
            )}
            {view === "assignment" && term.rooms.length === 0 && terms.length > 1 ? (
              <Alert>
                <AlertTitle>{t("rooms.unavailableTitle")}</AlertTitle>
                <AlertDescription>{t("rooms.unavailableHint")}</AlertDescription>
              </Alert>
            ) : null}
            {(isInspectingSavedRooms ? null : draftView) ?? (
              <Card className="gap-0 pt-0 print:contents">
                <RoomListHeader
                  eventId={eventId}
                  roomMode={term.roomMode}
                  isReadOnly={isInspectingSavedRooms}
                  isAnyBedListOpen={isAnyBedListOpen}
                  canCopy={terms.length > 1}
                  onToggleBeds={canToggleBeds ? toggleAllBeds : undefined}
                  onAddRoom={openNewRoom}
                  onCopyRooms={(trigger) => {
                    roomMenuTrigger.current = trigger
                    setIsCopying(true)
                  }}
                  onChangeMode={(trigger) => {
                    roomMenuTrigger.current = trigger
                    setPendingMode(term.roomMode === "GENDERED" ? "SHARED" : "GENDERED")
                  }}
                />
                {view === "overview" ? (
                  <RoomsOverview
                    term={term}
                    openRoomIds={beds.openIds}
                    onToggleRoom={toggleBeds}
                    paging={paging}
                    onShowAssignment={() => onSelectView("assignment")}
                    roomActions={roomActions}
                    isInRoomList
                    isReadOnly={isInspectingSavedRooms}
                    highlightedParticipant={highlightedParticipant}
                  />
                ) : (
                  <CardContent className="border-t border-border pt-4 print:hidden">
                    <RoomAssignmentsCard
                      term={term}
                      openRoomIds={beds.openIds}
                      onToggleRoom={toggleBeds}
                      paging={paging}
                      onAddRoom={openNewRoom}
                      roomActions={roomActions}
                    />
                  </CardContent>
                )}
              </Card>
            )}
          </>
        )}
      </RoomProposal>
      {pendingMode ? (
        <RoomModeDialog
          term={term}
          targetMode={pendingMode}
          onClose={() => setPendingMode(null)}
          onCloseAutoFocus={restoreRoomMenuFocus}
          onSaved={refresh}
        />
      ) : null}
      {isCopying ? (
        <CopyRoomsDialog
          target={term}
          sourceTerms={terms.filter((item) => item.id !== selected.id)}
          onClose={() => setIsCopying(false)}
          onCloseAutoFocus={restoreRoomMenuFocus}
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
    </RoomsPageLayout>
  )
}
