import { useTranslation } from "react-i18next"

import { CapacityProgress } from "@/components/atoms/CapacityProgress"
import { OverCapacityTooltip } from "@/components/molecules/OverCapacityTooltip"
import { cn } from "@/lib/utils"

import type { EventTerm } from "@/features/events/api/terms"

// Figma (Design system v2): Termíny · lůžka v řádku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28383-82994 (360 px: 28383-83284)
/** Confirmed of the event's beds, with a bar as on the event cards; a dash until there are rooms. */
export function TermOccupancy({ term, isMobile = false }: { term: EventTerm; isMobile?: boolean }) {
  const { t } = useTranslation("events")
  const label =
    term.capacity > 0
      ? t("terms.occupancy", { confirmed: term.confirmedCount, capacity: term.capacity })
      : t("list.noCapacity")

  return (
    <div className="flex w-full max-w-36 flex-col items-start gap-1 md:ml-auto">
      <div className="flex items-center gap-1 whitespace-nowrap">
        {isMobile ? (
          // Label grey and value emphasised, as the price under it.
          <span className="text-sm text-muted-foreground">
            {t("terms.bedsLabel")}{" "}
            <span className="font-medium text-foreground tabular-nums">
              {term.capacity > 0
                ? `${term.confirmedCount} / ${term.capacity}`
                : t("list.noCapacity")}
            </span>
          </span>
        ) : (
          <span className="text-xs font-medium tabular-nums md:text-sm">{label}</span>
        )}
        {term.capacity > 0 ? (
          <OverCapacityTooltip excess={term.confirmedCount - term.capacity} />
        ) : null}
      </div>
      {term.capacity > 0 ? (
        <CapacityProgress
          confirmed={term.confirmedCount}
          capacity={term.capacity}
          label={label}
          // Above the triangle's hover background, which reaches over the end of the bar.
          className={cn("relative z-20 h-1 w-full", isMobile && "bg-border")}
        />
      ) : null}
    </div>
  )
}
