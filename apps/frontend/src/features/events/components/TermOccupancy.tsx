import { useTranslation } from "react-i18next"

import { CapacityProgress } from "@/components/atoms/CapacityProgress"
import { cn } from "@/lib/utils"

import type { EventTerm } from "@/features/events/api/terms"

/** Confirmed of the event's beds, with a bar as on the event cards; a dash until there are rooms. */
export function TermOccupancy({ term, isMobile = false }: { term: EventTerm; isMobile?: boolean }) {
  const { t } = useTranslation("events")
  const label =
    term.capacity > 0
      ? t("terms.occupancy", { confirmed: term.confirmedCount, capacity: term.capacity })
      : t("list.noCapacity")
  const isOver = term.confirmedCount > term.capacity

  return (
    <div className="flex w-full max-w-36 flex-col items-start gap-1 md:ml-auto">
      {isMobile ? (
        // Label grey and value emphasised, as the price under it.
        <span className="text-sm text-muted-foreground">
          {t("terms.bedsLabel")}{" "}
          <span
            className={cn("font-medium text-foreground tabular-nums", isOver && "text-destructive")}
          >
            {term.capacity > 0 ? `${term.confirmedCount} / ${term.capacity}` : t("list.noCapacity")}
          </span>
        </span>
      ) : (
        <span
          className={cn(
            "text-xs font-medium tabular-nums md:text-sm",
            isOver && "text-destructive",
          )}
        >
          {label}
        </span>
      )}
      {term.capacity > 0 ? (
        <CapacityProgress
          confirmed={term.confirmedCount}
          capacity={term.capacity}
          label={label}
          className={cn("h-1 w-full", isMobile && "bg-border")}
        />
      ) : null}
    </div>
  )
}
