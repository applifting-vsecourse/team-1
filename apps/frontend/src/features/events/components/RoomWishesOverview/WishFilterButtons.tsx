import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { WISH_FILTERS, type WishFilter } from "@/features/events/lib/room-wishes"

/** The heading and the filter inside the card of the embedded overview. */
export function WishFilterButtons({
  counts,
  filter,
  onChange,
}: {
  counts: Record<WishFilter, number>
  filter: WishFilter
  onChange: (filter: WishFilter) => void
}) {
  const { t } = useTranslation("events")
  return (
    <div className="space-y-3 p-4">
      <h3 className="text-xl font-semibold">{t("roomWishes.title")}</h3>
      <div className="flex flex-wrap gap-2">
        {WISH_FILTERS.map((value) => (
          <Button
            key={value}
            type="button"
            variant="outline"
            size="sm"
            aria-pressed={filter === value}
            onClick={() => onChange(value)}
            className={cn("border-border", filter === value && "bg-accent text-accent-foreground")}
          >
            {t("roomWishes.filterCount", { label: t(`roomWishes.${value}`), count: counts[value] })}
          </Button>
        ))}
      </div>
    </div>
  )
}
