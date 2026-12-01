import { useQuery } from "@tanstack/react-query"
import { useWatch, type Control } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { currentLanguage } from "@/i18n"
import { formatCzk } from "@/lib/money"

import { costOverviewQueryOptions, type CostCalculation } from "@/features/economics/api/costs"
import { MAX_AMOUNT_CZK, MAX_QUANTITY, parseAmount } from "@/features/economics/lib/amount"

const box = "block rounded-control bg-wash px-4 py-3 text-sm font-medium"

/**
 * What a calculated item will plan, from what is typed. Nothing for a fixed amount, and nothing
 * until every number of the calculation is known.
 */
// Figma (Design system v2): #816 Výsledek výpočtu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-49424; #817 · node-id=27774-49655
export function CostCalculationResult({
  eventId,
  control,
}: {
  eventId: string
  control: Control<{
    name: string
    categoryId: string
    calculation: CostCalculation
    amount: string
    quantity: string
  }>
}) {
  const { t } = useTranslation("economics")
  const language = currentLanguage()
  const [calculation, amount, quantity] = useWatch({
    control,
    name: ["calculation", "amount", "quantity"],
  })
  const participantCount = useQuery(costOverviewQueryOptions(eventId, language)).data
    ?.participantCount
  const price = parseAmount(amount, language)
  const typed = parseAmount(quantity, language)
  const quantityCount = typed !== null && typed <= MAX_QUANTITY ? typed : null
  const count = calculation === "PER_COUNT" ? quantityCount : (participantCount ?? null)
  const total = price === null || price > MAX_AMOUNT_CZK || count === null ? null : price * count
  const isShown = calculation !== "FIXED" && total !== null

  return (
    <>
      {isShown ? (
        <output className={box}>
          {calculation === "PER_COUNT"
            ? `= ${formatCzk(total)}`
            : t("dialog.participantsResult", { participants: count, amount: formatCzk(total) })}
        </output>
      ) : null}
      {calculation === "PER_PARTICIPANT" ? (
        <p className="text-xs/4.5 font-medium text-muted-foreground">
          {t("dialog.participantsNote")}
        </p>
      ) : null}
    </>
  )
}
