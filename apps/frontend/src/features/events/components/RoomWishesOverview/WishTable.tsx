import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

import type { WishRow } from "@/features/events/lib/room-wishes"

import { EMBEDDED_ROW_LAYOUT, STANDALONE_ROW_LAYOUT } from "./constants"
import { WishTableRow } from "./WishTableRow"

export function WishTable({
  eventId,
  rows,
  isStandalone,
  header,
}: {
  eventId: string
  rows: WishRow[]
  isStandalone: boolean
  /** Shown above the columns, inside the card. */
  header?: ReactNode
}) {
  const { t } = useTranslation("events")
  return (
    <Card className="gap-0 overflow-hidden p-0">
      {header}
      <div
        className={cn(
          "hidden px-4 text-sm lg:grid",
          isStandalone
            ? "h-10 items-center border-b-2 font-semibold"
            : "bg-muted py-3 text-muted-foreground",
          isStandalone ? STANDALONE_ROW_LAYOUT : EMBEDDED_ROW_LAYOUT,
        )}
      >
        <span>{t("roomWishes.participant")}</span>
        <span>{t("roomWishes.wish")}</span>
        <span>{t("roomWishes.status")}</span>
      </div>
      {rows.length === 0 ? (
        <p
          className={cn(
            "border-t p-4 text-sm text-muted-foreground",
            isStandalone && "lg:border-t-0",
          )}
        >
          {t(isStandalone ? "roomWishes.noMatchingWishes" : "roomWishes.none")}
        </p>
      ) : (
        <ul>
          {rows.map((row) => (
            <WishTableRow
              key={`${row.participant.applicationTermId}:${row.wish.name}`}
              eventId={eventId}
              row={row}
              isStandalone={isStandalone}
            />
          ))}
        </ul>
      )}
    </Card>
  )
}
