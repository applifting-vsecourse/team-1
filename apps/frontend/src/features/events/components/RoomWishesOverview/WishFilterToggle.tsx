import { useTranslation } from "react-i18next"

import { ViewToggleGroup, ViewToggleGroupItem } from "@/components/molecules/ViewToggleGroup"

import { WISH_FILTERS, type WishFilter } from "@/features/events/lib/room-wishes"

/** The filter of the standalone view, above its table. */
export function WishFilterToggle({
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
    <ViewToggleGroup
      isGrid
      aria-label={t("roomWishes.status")}
      value={filter}
      onValueChange={(next) => {
        const selected = WISH_FILTERS.find((value) => value === next)
        if (selected) onChange(selected)
      }}
    >
      {WISH_FILTERS.map((value) => (
        <ViewToggleGroupItem
          key={value}
          value={value}
        >
          {t("roomWishes.standaloneFilterCount", {
            label: t(`roomWishes.${value}`),
            count: counts[value],
          })}
        </ViewToggleGroupItem>
      ))}
    </ViewToggleGroup>
  )
}
