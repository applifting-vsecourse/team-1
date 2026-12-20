import { useTranslation } from "react-i18next"

import {
  singleLockedRoom,
  termLine,
  type OtherTermOffer,
} from "@/features/events/components/room-assignment-terms"

// Figma: Přesunout účastníka · potvrzení zámku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-243820 · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-244094
export function RoomMoveLockDetails({
  offer,
  name,
  destination,
}: {
  offer: OtherTermOffer
  name: string
  destination: string
}) {
  const { t } = useTranslation("events")
  const lockedRoom = singleLockedRoom(offer)
  return (
    <>
      {t("roomLock.otherTermDescription", { term: termLine(offer.other), name, destination })}
      <br />
      {lockedRoom
        ? t("roomLock.otherRoomRetained", { room: lockedRoom.name })
        : t("roomLock.otherTermLocksRetained")}
    </>
  )
}
