import { useState } from "react"
import { useTranslation } from "react-i18next"

import {
  hasOfferLock,
  joinList,
  type OtherTermOffer,
} from "@/features/events/components/room-assignment-terms"
import { RoomAssignmentConfirmation } from "@/features/events/components/RoomAssignmentConfirmation"
import { RoomMoveLockDetails } from "@/features/events/components/RoomMoveLockDetails"

type LockableRoom = { id: string; name: string; isLocked?: boolean }

type Confirmation = {
  rooms: readonly (LockableRoom | null | undefined)[]
  name: string
  otherTerms?: OtherTermOffer[]
  destination?: string
  kind: "assign" | "move" | "remove"
}

type PendingConfirmation = Confirmation & {
  localLocks: LockableRoom[]
  otherLocks: OtherTermOffer[]
  proceed: (roomIds: string[]) => void
}

// Figma: Pokoj je zamčený · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28136-32848
// Assign: 28331-235382 / 28331-235908; move: 28136-32848 / 28136-33383; remove: 28331-236358 / 28331-236884.
export function useRoomLockConfirmation() {
  const { t } = useTranslation("events")
  const [pending, setPending] = useState<PendingConfirmation | null>(null)
  const confirm = (change: Confirmation, proceed: PendingConfirmation["proceed"]) => {
    const localLocks = change.rooms.filter((room): room is LockableRoom => room?.isLocked === true)
    const otherLocks = change.otherTerms?.filter(hasOfferLock) ?? []
    if (localLocks.length === 0 && otherLocks.length === 0) {
      proceed([])
      return
    }
    setPending({ ...change, localLocks, otherLocks, proceed })
  }
  const locked = pending
    ? [...pending.localLocks, ...pending.otherLocks.flatMap(({ lockedRooms }) => lockedRooms)]
    : []
  const names = [...new Set(locked.map(({ name }) => name))]
  const room = joinList(names, t("roomAssignments.and"))
  const titleKey = names.length > 1 ? "roomLock.multipleTitle" : "roomLock.title"
  const localNames = [...new Set(pending?.localLocks.map(({ name }) => name))]
  const retainedKey = localNames.length > 1 ? "roomLock.multipleRetained" : "roomLock.retained"
  return {
    confirm,
    dialog: pending ? (
      <RoomAssignmentConfirmation
        isRoomLock
        isCrossTermMove={pending.otherLocks.length > 0}
        title={names.length ? t(titleKey, { room }) : t("roomAssignmentLock.moveTitle")}
        description={
          <>
            {pending.localLocks.length > 0 ? (
              <>
                {t(`roomLock.${pending.kind}Description`, {
                  name: pending.name,
                  destination: pending.destination,
                })}
                <br />
                {t(retainedKey, { room: joinList(localNames, t("roomAssignments.and")) })}
              </>
            ) : null}
            {pending.otherLocks.map((offer, index) => (
              <span
                className={index > 0 || pending.localLocks.length > 0 ? "mt-2 block" : "block"}
                key={offer.other.termId}
              >
                <RoomMoveLockDetails
                  offer={offer}
                  name={pending.name}
                  destination={pending.destination ?? ""}
                />
              </span>
            ))}
          </>
        }
        action={t(`roomLock.${pending.kind}Confirm`)}
        onClose={() => setPending(null)}
        onConfirm={() => {
          setPending(null)
          pending.proceed([...new Set(locked.map(({ id }) => id))])
        }}
      />
    ) : null,
  }
}
