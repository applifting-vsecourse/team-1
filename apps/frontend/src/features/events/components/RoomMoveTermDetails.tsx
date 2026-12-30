import { Lock } from "lucide-react"
import { useTranslation } from "react-i18next"

import {
  hasOfferLock,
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
  const lockedRoom = singleLockedRoom(offer)
  return (
    <div className="flex flex-col gap-1 text-sm text-muted-foreground">
      {offer.currentAssignment ? (
        <p>{t("roomAssignments.alsoMoveNowIn", { room: offer.currentAssignment.room.name })}</p>
      ) : null}
      {shouldShowCapacity && offer.state === "missing" ? (
        <p>{t("roomAssignments.alsoMoveMissing")}</p>
      ) : null}
      {shouldShowCapacity && offer.state === "full" ? <p>{t("roomAssignments.alsoFull")}</p> : null}
      {offer.state !== "missing" && hasOfferLock(offer) ? (
        <p className="flex items-start gap-1.5">
          <Lock
            aria-hidden
            className="mt-0.5 size-4 shrink-0"
          />
          <span>
            {lockedRoom
              ? t("roomLock.otherRoomNote", { room: lockedRoom.name })
              : t("roomLock.otherTermLocksNote")}
          </span>
        </p>
      ) : null}
    </div>
  )
}
