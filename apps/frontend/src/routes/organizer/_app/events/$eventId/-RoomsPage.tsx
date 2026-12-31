import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"

import { IndividualRequestsCard } from "@/features/events/components/IndividualRequestsCard"
import { NightlyView } from "@/features/events/components/NightlyView/NightlyView"
import { RoomsManager } from "@/features/events/components/RoomsManager/RoomsManager"
import { RoomsPageLayout } from "@/features/events/components/RoomsPageLayout"
import type { RoomsViewToolbarProps } from "@/features/events/components/RoomsViewToolbar"
import { RoomWishesOverview } from "@/features/events/components/RoomWishesOverview/RoomWishesOverview"
import { useCurrentDay } from "@/features/events/hooks/useCurrentDay"
import { useRoomDraft } from "@/features/events/hooks/useRoomDraft"
import { useRoomGroupActions } from "@/features/events/hooks/useRoomGroupActions"
import { useRoomOverviewNavigation } from "@/features/events/hooks/useRoomOverviewNavigation"
import type { RoomPaging } from "@/features/events/hooks/useRoomPaging"
import { useRoomSettingsDialogs } from "@/features/events/hooks/useRoomSettingsDialogs"
import { useTermRooms } from "@/features/events/hooks/useTermRooms"
import {
  pickAccommodationTerm,
  type AccommodationTerm,
} from "@/features/events/lib/accommodation-term"
import { countOpenWishes } from "@/features/events/lib/room-wishes"
import type { RoomsView } from "@/features/events/lib/rooms-search"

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
  const { selectedTerm, selectableTerms, selected } = pickAccommodationTerm(
    terms,
    termId,
    useCurrentDay(view === "nightly"),
  )
  const selectView = (next: RoomsView) => {
    if (view === "nightly" && selected && selected.id !== selectedTerm?.id) {
      onSelectView(next, selected.id)
    } else {
      onSelectView(next)
    }
  }
  const { rooms, assignments, refresh } = useTermRooms({
    eventId,
    termId: selected?.id,
    isRoomListShown: view !== "nightly" && view !== "wishes",
  })
  const assignedRooms = assignments.data?.rooms
  // The unsaved draft and an open dialog outlive a switch to another view.
  const { draft, changeDraft, dropDraft } = useRoomDraft(selected?.id)
  const dialogs = useRoomSettingsDialogs()
  const navigation = useRoomOverviewNavigation({
    eventId,
    termId: selected?.id,
    view,
    rooms: assignedRooms,
    hasDraft: draft !== null,
    onSelectView,
  })
  const groups = useRoomGroupActions({
    termId: selected?.id,
    rooms: assignedRooms,
    isAvailable: view === "assignment" && terms.length > 1,
  })
  const toolbar: RoomsViewToolbarProps | undefined =
    selected || view === "nightly"
      ? {
          view,
          onSelectView: selectView,
          selectedTermId: selected?.id,
          terms: selectableTerms,
          onSelectTerm: (next) => {
            dropDraft()
            onSelectTerm(next)
          },
          wishCount: countOpenWishes(assignments.data),
          isPrintDisabled:
            selected && view !== "requests" && view !== "wishes"
              ? view !== "nightly" && !rooms.data?.rooms.length
              : undefined,
        }
      : undefined
  const loadError = rooms.isError ? (
    <ErrorState
      title={t("rooms.loadFailed")}
      error={rooms.error}
      onRetry={() => void rooms.refetch()}
    />
  ) : null

  const content = () => {
    if (view === "nightly") {
      return (
        <NightlyView
          eventId={eventId}
          term={selected}
          onShowAssignment={() => selectView("assignment")}
        />
      )
    }
    if (!selected) return <p className="text-sm text-muted-foreground">{t("rooms.noTerms")}</p>
    if (view === "wishes") {
      return (
        <RoomWishesOverview
          eventId={eventId}
          termId={selected.id}
          isStandalone
        />
      )
    }
    if (view === "requests") {
      return (
        <IndividualRequestsCard
          key={selected.id}
          eventId={eventId}
          termId={selected.id}
          assignments={assignments}
          onShowParticipant={navigation.showParticipant}
        />
      )
    }
    const term = rooms.data
    if (!term) return loadError ?? <LoadingState />
    return (
      <>
        {loadError}
        <RoomsManager
          eventId={eventId}
          term={term}
          terms={terms}
          view={view}
          assignedRooms={assignedRooms}
          draft={draft}
          onDraftChange={changeDraft}
          navigation={navigation}
          groups={groups}
          dialogs={dialogs}
          paging={
            onPageChange
              ? { page: page ?? 0, onPageChange }
              : view === "overview"
                ? navigation.overviewPaging
                : undefined
          }
          onChanged={refresh}
        />
      </>
    )
  }
  return (
    <RoomsPageLayout
      view={view}
      toolbar={toolbar}
    >
      {content()}
    </RoomsPageLayout>
  )
}
