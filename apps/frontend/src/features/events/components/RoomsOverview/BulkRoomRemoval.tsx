import { useRef, type ReactNode, type RefObject } from "react"

import type { TermRooms } from "@/features/events/api/rooms"
import { type useBulkRoomRemoval } from "@/features/events/components/RoomsOverview/hooks/useBulkRoomRemoval"

import { BulkRoomDeleteDialog } from "./BulkRoomDeleteDialog"
import { RoomRemovalResult } from "./RoomRemovalResult"
import { RoomSelectionBar } from "./RoomSelectionBar"

/** Around the list of rooms: what was removed, the bar with the selection and its confirmation. */
export function BulkRoomRemoval({
  term,
  bulk,
  selectedOnPageCount,
  listRef,
  children,
}: {
  term: TermRooms
  /** Missing where rooms cannot be removed; then only the list is shown. */
  bulk?: ReturnType<typeof useBulkRoomRemoval>
  selectedOnPageCount: number
  /** Takes the focus after the dialog when the button that opened it is gone. */
  listRef: RefObject<HTMLUListElement | null>
  children: ReactNode
}) {
  const deleteTrigger = useRef<HTMLButtonElement>(null)
  return (
    <>
      {bulk?.result ? (
        <RoomRemovalResult
          result={bulk.result}
          onClose={bulk.dismissResult}
        />
      ) : null}
      {bulk && bulk.selected.length > 0 ? (
        <RoomSelectionBar
          count={bulk.selected.length}
          emptyCount={bulk.selectable.length}
          otherPageCount={bulk.selected.length - selectedOnPageCount}
          deleteTrigger={deleteTrigger}
          onSelectAll={() => bulk.update(bulk.selectable, true)}
          onClear={bulk.clear}
          onDelete={bulk.open}
        />
      ) : null}
      {children}
      {bulk?.confirmation ? (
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
    </>
  )
}
