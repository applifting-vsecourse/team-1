import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

import { RoomApplicationName } from "@/features/events/components/RoomApplicationName"
import { participantName } from "@/features/events/lib/room-assignment-labels"
import type { WishRow } from "@/features/events/lib/room-wishes"

import { EMBEDDED_ROW_LAYOUT, STANDALONE_ROW_LAYOUT } from "./constants"
import { WishStatus } from "./WishStatus"

/** One wish: who asked and where they sleep, whom they asked for, and whether it worked out. */
export function WishTableRow({
  eventId,
  row: { participant, roomName, wish },
  isStandalone,
}: {
  eventId: string
  row: WishRow
  isStandalone: boolean
}) {
  const { t } = useTranslation("events")
  return (
    <li
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-y-1 border-t px-4 py-3",
        isStandalone && "first:border-t-0",
        isStandalone ? STANDALONE_ROW_LAYOUT : EMBEDDED_ROW_LAYOUT,
      )}
    >
      <div className="min-w-0 break-words">
        <RoomApplicationName
          eventId={eventId}
          applicationId={participant.applicationId}
          name={participantName(participant)}
          className={cn("font-medium lg:text-sm", isStandalone && "text-sm")}
        />
        {roomName && <p className="text-sm text-muted-foreground">{roomName}</p>}
      </div>
      <div className="col-span-2 row-start-2 min-w-0 text-sm break-words lg:col-span-1 lg:col-start-2 lg:row-start-1">
        <span className="lg:hidden">
          {t("roomWishes.wishName", { name: wish.name })}
          {isStandalone && wish.roomName ? ` · ${wish.roomName}` : null}
        </span>
        <span className="hidden lg:inline">{wish.name}</span>
        {wish.roomName ? (
          <p className={cn("text-muted-foreground", isStandalone && "hidden lg:block")}>
            {wish.roomName}
          </p>
        ) : null}
      </div>
      <div className="col-span-2 row-start-3 pt-1 lg:col-span-1 lg:col-start-3 lg:row-start-1 lg:pt-0">
        <WishStatus
          status={wish.status}
          isStandalone={isStandalone}
        />
      </div>
    </li>
  )
}
