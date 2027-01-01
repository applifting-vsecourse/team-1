import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

import { RoomGroupDialog } from "@/features/events/components/RoomGroupDialog/RoomGroupDialog"
import { RoomProposal } from "@/features/events/components/RoomProposal/RoomProposal"
import { useRoomLockToggle } from "@/features/events/components/RoomsManager/hooks/useRoomLockToggle"
import { RoomsOverview } from "@/features/events/components/RoomsOverview/RoomsOverview"
import type { AccommodationTerm } from "@/features/events/lib/accommodation-term"
import { occupiedBeds } from "@/features/events/lib/room-assignment-labels"
import type { RoomDraft } from "@/features/events/lib/room-proposal"

import { RoomDistribution } from "./RoomDistribution"
import { RoomSettingsDialogs } from "./RoomSettingsDialogs"
import { SavedRoomList, type RoomListOptions } from "./SavedRoomList"

/** The rooms of one term: the proposal of a distribution, the rooms in the chosen view and their settings. */
export function RoomsManager({
  terms,
  draft,
  onDraftChange,
  ...list
}: RoomListOptions & {
  /** All active terms of the event; rooms can be copied from the other ones. */
  terms: AccommodationTerm[]
  draft: RoomDraft | null
  onDraftChange: (draft: RoomDraft | null) => void
}) {
  const { t } = useTranslation("events")
  const { eventId, term, view, navigation, groups, dialogs, onChanged } = list
  const roomLock = useRoomLockToggle(eventId)
  const { isInspectingSavedRooms } = navigation
  const { roomType, groupSource, closeGroup } = groups
  const canCopy = terms.length > 1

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
            {view === "assignment" && term.rooms.length === 0 && canCopy ? (
              <Alert>
                <AlertTitle>{t("rooms.unavailableTitle")}</AlertTitle>
                <AlertDescription>{t("rooms.unavailableHint")}</AlertDescription>
              </Alert>
            ) : null}
            {(isInspectingSavedRooms ? null : draftView) ?? (
              <SavedRoomList
                {...list}
                roomLock={roomLock}
                canCopy={canCopy}
                hasDraft={draft !== null}
              />
            )}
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
