import { useTranslation } from "react-i18next"

import { WarningTooltip } from "@/components/molecules/WarningTooltip"

/** Nothing up to the limit: full is not over. */
export function OverCapacityTooltip({ excess }: { excess: number }) {
  const { t } = useTranslation("common")

  return excess > 0 ? <WarningTooltip text={t("overCapacity", { count: excess })} /> : null
}
