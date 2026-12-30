import { useTranslation } from "react-i18next"

import { ViewToggleGroup, ViewToggleGroupItem } from "@/components/molecules/ViewToggleGroup"

export type EconomicsView = "result" | "costs" | "income" | "scenarios"

export function EconomicsViews({
  view,
  onChange,
}: {
  view: EconomicsView
  /** Only with a view other than the current one. */
  onChange: (view: EconomicsView) => void
}) {
  const { t } = useTranslation("economics")

  return (
    <ViewToggleGroup
      isGrid
      value={view}
      aria-label={t("views.label")}
      onValueChange={(value) => {
        if (value) onChange(value as EconomicsView)
      }}
    >
      <ViewToggleGroupItem value="result">{t("views.result")}</ViewToggleGroupItem>
      <ViewToggleGroupItem value="costs">{t("views.costs")}</ViewToggleGroupItem>
      <ViewToggleGroupItem value="income">{t("income.title")}</ViewToggleGroupItem>
      <ViewToggleGroupItem value="scenarios">{t("views.scenarios")}</ViewToggleGroupItem>
    </ViewToggleGroup>
  )
}
