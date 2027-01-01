import { useTranslation } from "react-i18next"

import { CapacityProgress } from "@/components/atoms/CapacityProgress"
import { OverCapacityTooltip } from "@/components/molecules/OverCapacityTooltip"
import { cn } from "@/lib/utils"

import type { EventTerm } from "@/features/events/api/terms"

// Figma (Design system v2): Termíny · lůžka v řádku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28383-82994 (360 px: 28383-83284)
/** Taken of the term's beds, with a bar as on the event cards; a dash until there are rooms. */
export function TermOccupancy({ term, isMobile = false }: { term: EventTerm; isMobile?: boolean }) {
  const { t } = useTranslation("events")
  // The organizing team takes beds too (D-372), as in Kapacita.
  const occupied = term.confirmedCount + term.teamCount
  const label =
    term.capacity > 0
      ? t("terms.occupancy", { confirmed: occupied, capacity: term.capacity })
      : t("list.noCapacity")

  return (
    // Never narrower than the ratio and its triangle: the dates beside it wrap instead of the price
    // being covered.
    <div className="flex w-full max-w-36 min-w-fit flex-col items-start gap-1 md:ml-auto">
      <div className="flex items-center gap-1 whitespace-nowrap">
        {isMobile ? (
          // Label grey and value emphasised, as the price under it.
          <span className="text-sm text-muted-foreground">
            {t("terms.bedsLabel")}{" "}
            <span className="font-medium text-foreground tabular-nums">
              {term.capacity > 0 ? `${occupied} / ${term.capacity}` : t("list.noCapacity")}
            </span>
          </span>
        ) : (
          <span className="text-xs font-medium tabular-nums md:text-sm">{label}</span>
        )}
        {/* Reserve the space even when full so the term name beside it wraps the same way. */}
        <span className="flex w-8 shrink-0">
          <OverCapacityTooltip excess={occupied - term.capacity} />
        </span>
      </div>
      {term.capacity > 0 ? (
        <CapacityProgress
          confirmed={term.confirmedCount}
          team={term.teamCount}
          capacity={term.capacity}
          label={label}
          // Above the triangle's hover background, but taps go through to its 44 px target.
          className={cn("pointer-events-none relative z-20 h-1 w-full", isMobile && "bg-border")}
        />
      ) : null}
    </div>
  )
}
