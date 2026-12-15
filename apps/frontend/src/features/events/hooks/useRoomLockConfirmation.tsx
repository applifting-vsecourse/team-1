import { useState } from "react"
import { useTranslation } from "react-i18next"

import { joinList } from "@/features/events/components/room-assignment-terms"
import { RoomAssignmentConfirmation } from "@/features/events/components/RoomAssignmentConfirmation"

type LockableRoom = { id: string; name: string; isLocked?: boolean }

type Confirmation = {
  rooms: readonly (LockableRoom | null | undefined)[]
  name: string
  destination?: string
  kind: "assign" | "move" | "remove"
}

type PendingConfirmation = Confirmation & {
  locked: LockableRoom[]
  proceed: (roomIds: string[]) => void
}

// Figma: Pokoj je zamčený · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28136-32848
// Assign: 28331-235382 / 28331-235908; move: 28136-32848 / 28136-33383; remove: 28331-236358 / 28331-236884.
export function useRoomLockConfirmation() {
  const { t } = useTranslation("events")
  const [pending, setPending] = useState<PendingConfirmation | null>(null)
  const confirm = (change: Confirmation, proceed: PendingConfirmation["proceed"]) => {
    const locked = change.rooms.filter((room): room is LockableRoom => room?.isLocked === true)
    if (locked.length === 0) {
      proceed([])
      return
    }
    setPending({ ...change, locked, proceed })
  }
  const names = pending ? [...new Set(pending.locked.map(({ name }) => name))] : []
  const room = joinList(names, t("roomAssignments.and"))
  const titleKey = names.length > 1 ? "roomLock.multipleTitle" : "roomLock.title"
  const retainedKey = names.length > 1 ? "roomLock.multipleRetained" : "roomLock.retained"
  return {
    confirm,
    dialog: pending ? (
      <RoomAssignmentConfirmation
        isRoomLock
        title={t(titleKey, { room })}
        description={
          <>
            {t(`roomLock.${pending.kind}Description`, {
              name: pending.name,
              destination: pending.destination,
            })}
            <br />
            {t(retainedKey, { room })}
          </>
        }
        action={t(`roomLock.${pending.kind}Confirm`)}
        onClose={() => setPending(null)}
        onConfirm={() => {
          setPending(null)
          pending.proceed(pending.locked.map(({ id }) => id))
        }}
      />
    ) : null,
  }
}
