import type { TermRooms } from "@/features/events/api/rooms"
import { CopyRoomsDialog } from "@/features/events/components/CopyRoomsDialog/CopyRoomsDialog"
import { DeleteRoomDialog } from "@/features/events/components/DeleteRoomDialog/DeleteRoomDialog"
import { RoomDialog } from "@/features/events/components/RoomDialog"
import { RoomExtraBedsDialog } from "@/features/events/components/RoomExtraBedsDialog/RoomExtraBedsDialog"
import { RoomModeDialog } from "@/features/events/components/RoomModeDialog"
import { useRoomChanges } from "@/features/events/components/RoomsManager/hooks/useRoomChanges"
import type { useRoomSettingsDialogs } from "@/features/events/hooks/useRoomSettingsDialogs"
import type { AccommodationTerm } from "@/features/events/lib/accommodation-term"

/** The dialogs that change the rooms of a term; each gives the focus back to what opened it. */
export function RoomSettingsDialogs({
  eventId,
  term,
  terms,
  dialogs,
  onChanged,
}: {
  eventId: string
  term: TermRooms
  terms: AccommodationTerm[]
  dialogs: ReturnType<typeof useRoomSettingsDialogs>
  onChanged: () => Promise<void>
}) {
  const { announceCopied, announceSaved } = useRoomChanges({ eventId, term, onChanged })
  const { dialog, replace, close, restoreFocus } = dialogs
  if (!dialog) return null
  switch (dialog.kind) {
    case "mode":
      return (
        <RoomModeDialog
          term={term}
          targetMode={dialog.targetMode}
          onClose={close}
          onCloseAutoFocus={restoreFocus}
          onSaved={onChanged}
        />
      )
    case "copy":
      return (
        <CopyRoomsDialog
          target={term}
          sourceTerms={terms.filter((item) => item.id !== term.termId)}
          onClose={close}
          onCloseAutoFocus={restoreFocus}
          onCopied={announceCopied}
        />
      )
    case "add":
    case "edit": {
      const room = dialog.kind === "edit" ? dialog.room : undefined
      return (
        <RoomDialog
          key={room?.id ?? "new"}
          term={term}
          room={room}
          onClose={close}
          onCloseAutoFocus={restoreFocus}
          onSaved={announceSaved}
          onDelete={(deleted) => replace({ kind: "delete", room: deleted })}
        />
      )
    }
    case "extraBeds":
      return (
        <RoomExtraBedsDialog
          key={dialog.room.id}
          term={term}
          room={dialog.room}
          onClose={close}
          onCloseAutoFocus={restoreFocus}
          onSaved={onChanged}
        />
      )
    case "delete":
      return (
        <DeleteRoomDialog
          term={term}
          room={dialog.room}
          onClose={close}
          onCloseAutoFocus={restoreFocus}
          onSaved={onChanged}
        />
      )
  }
}
