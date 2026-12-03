import { useTranslation } from "react-i18next"

import { ViewToggleGroup, ViewToggleGroupItem } from "@/components/molecules/ViewToggleGroup"

export function EconomicsViews({
  view,
  onChange,
}: {
  view: "result" | "costs"
  onChange: () => void
}) {
  const { t } = useTranslation("economics")

  return (
    <ViewToggleGroup
      value={view}
      aria-label={t("views.label")}
      onValueChange={(value) => {
        if (value) onChange()
      }}
    >
      <ViewToggleGroupItem value="result">{t("views.result")}</ViewToggleGroupItem>
      <ViewToggleGroupItem value="costs">{t("views.costs")}</ViewToggleGroupItem>
    </ViewToggleGroup>
  )
}
