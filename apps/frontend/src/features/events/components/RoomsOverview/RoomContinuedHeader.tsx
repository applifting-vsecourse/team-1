import { useTranslation } from "react-i18next"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { NightlyRoomIcon } from "@/features/events/components/NightlyRoomIcon"
import { occupiedBeds } from "@/features/events/lib/room-assignment-labels"

/** The header repeated on the next page of a room that is longer than one page. */
export function RoomContinuedHeader({ room }: { room: AssignmentRoom }) {
  const { t } = useTranslation("events")
  return (
    <div className="hidden items-center gap-2 px-2 py-2 print:flex">
      <h3 className="font-semibold break-words">
        {room.name} · {t("roomOverview.continued")}
      </h3>
      <span className="text-black/70 lowercase">
        {room.gender ? (
          <NightlyRoomIcon
            gender={room.gender}
            isPrintOnly
          />
        ) : (
          t("roomOverview.mixed")
        )}
      </span>
      <span className="ml-auto text-sm font-semibold whitespace-nowrap">
        {occupiedBeds(room)} / {room.beds}
      </span>
    </div>
  )
}
