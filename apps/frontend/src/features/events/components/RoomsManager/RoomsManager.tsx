import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent } from "@/components/ui/card"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import type { TermRooms } from "@/features/events/api/rooms"
import { RoomAssignmentsCard } from "@/features/events/components/RoomAssignmentsCard/RoomAssignmentsCard"
import { RoomGroupDialog } from "@/features/events/components/RoomGroupDialog/RoomGroupDialog"
import { RoomProposal } from "@/features/events/components/RoomProposal/RoomProposal"
import { useRoomLockToggle } from "@/features/events/components/RoomsManager/hooks/useRoomLockToggle"
import { expandableRoomIds } from "@/features/events/components/RoomsManager/lib/expandable-rooms"
import { RoomsOverview } from "@/features/events/components/RoomsOverview/RoomsOverview"
import type { useRoomGroupActions } from "@/features/events/hooks/useRoomGroupActions"
import type { useRoomOverviewNavigation } from "@/features/events/hooks/useRoomOverviewNavigation"
import type { RoomPaging } from "@/features/events/hooks/useRoomPaging"
import type { useRoomSettingsDialogs } from "@/features/events/hooks/useRoomSettingsDialogs"
import type { AccommodationTerm } from "@/features/events/lib/accommodation-term"
import { occupiedBeds } from "@/features/events/lib/room-assignment-labels"
import type { RoomDraft } from "@/features/events/lib/room-proposal"

import { RoomDistribution } from "./RoomDistribution"
import { RoomListHeader } from "./RoomListHeader"
import { RoomRowActions } from "./RoomRowActions"
import { RoomSettingsDialogs } from "./RoomSettingsDialogs"

/** The rooms of one term: the proposal of a distribution, the rooms in the chosen view and their settings. */
export function RoomsManager({
  eventId,
  term,
  terms,
  view,
  assignedRooms,
  draft,
  onDraftChange,
  navigation,
  groups,
  dialogs,
  paging,
  onChanged,
}: {
  eventId: string
  term: TermRooms
  /** All active terms of the event; rooms can be copied from the other ones. */
  terms: AccommodationTerm[]
  view: "assignment" | "overview"
  assignedRooms: AssignmentRoom[] | undefined
  draft: RoomDraft | null
  onDraftChange: (draft: RoomDraft | null) => void
  navigation: ReturnType<typeof useRoomOverviewNavigation>
  groups: ReturnType<typeof useRoomGroupActions>
  paging: RoomPaging | undefined
  dialogs: ReturnType<typeof useRoomSettingsDialogs>
  onChanged: () => Promise<void>
}) {
  const { t } = useTranslation("events")
  const roomLock = useRoomLockToggle(eventId)
  const { isInspectingSavedRooms, openRoomIds, setOpenRoomIds, toggleBeds } = navigation
  const { roomType, groupSource, closeGroup } = groups
  const expandableIds = expandableRoomIds(view, term.rooms, assignedRooms)
  const isAnyBedListOpen = expandableIds.some((id) => openRoomIds.has(id))
  const canToggleBeds = expandableIds.length > 0 && (isInspectingSavedRooms || draft === null)
  const openNewRoom = (trigger: HTMLButtonElement) => dialogs.open({ kind: "add" }, trigger)
  const roomActions = (roomId: string) => {
    const room = term.rooms.find((item) => item.id === roomId)
    return room ? (
      <RoomRowActions
        term={term}
        room={room}
        roomLock={roomLock}
        groups={groups}
        dialogs={dialogs}
      />
    ) : null
  }
  const roomList = {
    term,
    openRoomIds,
    onToggleRoom: toggleBeds,
    paging,
    onAddRoom: openNewRoom,
    roomActions,
  }
  const listHeader = (
    <RoomListHeader
      eventId={eventId}
      roomMode={term.roomMode}
      isReadOnly={isInspectingSavedRooms}
      isAnyBedListOpen={isAnyBedListOpen}
      canCopy={terms.length > 1}
      onToggleBeds={
        canToggleBeds ? () => setOpenRoomIds(isAnyBedListOpen ? [] : expandableIds) : undefined
      }
      onAddRoom={openNewRoom}
      onCopyRooms={(trigger) => dialogs.open({ kind: "copy" }, trigger)}
      onChangeMode={(trigger) =>
        dialogs.open(
          { kind: "mode", targetMode: term.roomMode === "GENDERED" ? "SHARED" : "GENDERED" },
          trigger,
        )
      }
    />
  )
  return (
    <>
      {view === "assignment" || (draft !== null && !isInspectingSavedRooms) ? (
        <RoomsOverview
          term={term}
          isPrintOnly
        />
      ) : null}
      <RoomProposal
        key={term.termId}
        term={term}
        view={view}
        draft={draft}
        onDraftChange={onDraftChange}
      >
        {({ action, notices, draftView }) => (
          <>
            <RoomDistribution
              term={term}
              isInspectingSavedRooms={isInspectingSavedRooms}
              proposalAction={action}
              proposalNotices={notices}
              onChanged={onChanged}
            />
            {view === "assignment" && term.rooms.length === 0 && terms.length > 1 ? (
              <Alert>
                <AlertTitle>{t("rooms.unavailableTitle")}</AlertTitle>
                <AlertDescription>{t("rooms.unavailableHint")}</AlertDescription>
              </Alert>
            ) : null}
            {(isInspectingSavedRooms ? null : draftView) ??
              (view === "overview" ? (
                <RoomsOverview
                  key={term.termId}
                  {...roomList}
                  listHeader={listHeader}
                  onRoomsDeleted={onChanged}
                  isInRoomList
                  isReadOnly={isInspectingSavedRooms}
                  highlightedParticipant={navigation.highlightedParticipant}
                />
              ) : (
                <Card className="gap-0 pt-0 print:contents">
                  {listHeader}
                  <CardContent className="border-t border-border pt-4 print:hidden">
                    <RoomAssignmentsCard {...roomList} />
                  </CardContent>
                </Card>
              ))}
          </>
        )}
      </RoomProposal>
      {groupSource && (
        <RoomGroupDialog
          key={groupSource.id}
          eventId={eventId}
          termId={term.termId}
          roomId={groupSource.id}
          roomName={groupSource.name}
          roomSummary={`${groupSource.name} · ${roomType(groupSource)} · ${occupiedBeds(groupSource)} / ${groupSource.beds}`}
          sourceTerm={term}
          onClose={closeGroup}
          onCloseAutoFocus={dialogs.restoreFocus}
        />
      )}
      <RoomSettingsDialogs
        eventId={eventId}
        term={term}
        terms={terms}
        dialogs={dialogs}
        onChanged={onChanged}
      />
    </>
  )
}
