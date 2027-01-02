import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

import { ROOM_COLUMNS } from "./constants"

/** The heading of the compact list on a desktop; `children` stand before the first column. */
export function RoomListColumns({ children }: { children: ReactNode }) {
  const { t } = useTranslation("events")
  return (
    <div
      className={cn(
        "hidden items-center gap-2 px-4 text-sm font-medium md:grid print:hidden",
        ROOM_COLUMNS,
      )}
    >
      <div className="flex items-center gap-3">
        {children}
        <span>{t("roomAssignments.roomColumn")}</span>
      </div>
      <span>{t("rooms.capacityColumn")}</span>
      <span>{t("roomAssignments.occupancyColumn")}</span>
    </div>
  )
}
