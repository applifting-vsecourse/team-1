import { Lock } from "lucide-react"
import { useTranslation } from "react-i18next"

import {
  singleLockedRoom,
  type OtherTermOffer,
} from "@/features/events/components/room-assignment-terms"

export function RoomMoveTermDetails({
  offer,
  shouldShowCapacity = true,
}: {
  offer: OtherTermOffer
  shouldShowCapacity?: boolean
}) {
  const { t } = useTranslation("events")
  const lockedRoom = offer.state === "missing" ? undefined : singleLockedRoom(offer)
  const hasCapacityNote = shouldShowCapacity && offer.state !== "free"
  // An empty wrapper would still take a gap in the rows around it.
  if (!offer.currentAssignment && !hasCapacityNote && !lockedRoom) return null
  return (
    <div className="flex flex-col gap-1 text-sm text-muted-foreground">
      {offer.currentAssignment ? (
        <p>{t("roomAssignments.alsoMoveNowIn", { room: offer.currentAssignment.room.name })}</p>
      ) : null}
      {shouldShowCapacity && offer.state === "missing" ? (
        <p>{t("roomAssignments.alsoMoveMissing")}</p>
      ) : null}
      {shouldShowCapacity && offer.state === "full" ? <p>{t("roomAssignments.alsoFull")}</p> : null}
      {lockedRoom ? (
        <p className="flex items-start gap-1.5">
          <Lock
            aria-hidden
            className="mt-0.5 size-4 shrink-0"
          />
          <span>{t("roomLock.otherRoomNote", { room: lockedRoom.name })}</span>
        </p>
      ) : null}
    </div>
  )
}
