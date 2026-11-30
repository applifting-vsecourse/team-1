import type { TFunction } from "i18next"

import { INTL_LOCALES, type Language } from "@/i18n"
import { formatCzk } from "@/lib/money"

import type { CostOverview } from "@/features/economics/api/costs"

/** How an item is calculated, as its row says it: „Fixed amount“ or „CZK 2,090 × 96“. */
export function calculationText(
  item: CostOverview["categories"][number]["items"][number],
  t: TFunction<"economics">,
  language: Language,
): string {
  if (item.calculation === "FIXED") return t("calculation.FIXED")
  const count = item.calculation === "PER_COUNT" ? item.quantity : item.participantCount
  return `${formatCzk(item.amount, language)} × ${new Intl.NumberFormat(INTL_LOCALES[language]).format(count ?? 0)}`
}
