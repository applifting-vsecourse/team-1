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

  return (
    <div className="flex w-full max-w-36 flex-col items-start gap-1 md:ml-auto">
      <span
        className={cn(
          "font-medium tabular-nums",
          isMobile ? "text-sm" : "text-xs md:text-sm",
          term.confirmedCount > term.capacity && "text-destructive",
        )}
      >
        {label}
      </span>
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
