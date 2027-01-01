import { TriangleAlert } from "lucide-react"
import { useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { Checkbox } from "@/components/ui/checkbox"
import { FormControl, FormDescription, FormField, FormItem, FormLabel } from "@/components/ui/form"
import { currentLanguage } from "@/i18n"
import { parseAmount } from "@/lib/amount"
import { formatCzk } from "@/lib/money"

import type { Reserve } from "@/features/economics/api/costs"

// Figma (Design system v2): Zapsat výdaj · hradit z rezervy · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-260046 (360 px: 28339-260218)
export function ExpenseReserveField({
  reserve,
  drawId,
  isCheckingDraw,
  isDrawUnknown,
}: {
  reserve?: Reserve | null
  drawId?: string
  isCheckingDraw: boolean
  isDrawUnknown: boolean
}) {
  const { t } = useTranslation(["economics", "errors"])
  const { control } = useFormContext<{ amount: string; fromReserve: boolean }>()
  const [amount, isDrawn] = useWatch({ control, name: ["amount", "fromReserve"] })
  const isAvailable = reserve && !reserve.closed
  if (!isAvailable && !isDrawn) return null

  // A refresh after a lost response may already include this draft in the paid total.
  const draw = reserve?.expenses.find(({ id }) => id === drawId)
  const balance = reserve ? reserve.amount - reserve.paid + (draw?.amount ?? 0) : 0
  const overdraw = (parseAmount(amount, currentLanguage()) ?? 0) - balance

  return (
    <FormField
      control={control}
      name="fromReserve"
      render={({ field }) => (
        <FormItem className="gap-1">
          <div className="flex items-center gap-3 py-2">
            <FormControl>
              <Checkbox
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
              />
            </FormControl>
            <FormLabel className="text-base font-normal">{t("expense.fromReserve")}</FormLabel>
          </div>
          <FormDescription className="flex flex-col gap-1 pl-8">
            {isAvailable ? (
              <>
                <span>
                  {t("expense.fromReserveHint")}
                  <br />
                  {t("expense.reserveLeft", { amount: formatCzk(Math.max(0, balance)) })}
                </span>
                {isDrawn && !isCheckingDraw && overdraw > 0 ? (
                  <span
                    role="status"
                    className="flex items-center gap-1 font-medium text-field-error"
                  >
                    <TriangleAlert
                      aria-hidden
                      className="size-4 shrink-0"
                    />
                    {t(isDrawUnknown ? "expense.possibleOverdraw" : "expense.reserveOverdraw", {
                      amount: formatCzk(overdraw),
                    })}
                  </span>
                ) : null}
              </>
            ) : (
              <span className="text-field-error">
                {t(reserve ? "errors:COST_RESERVE_CLOSED" : "errors:COST_EXPENSE_RESERVE_MISSING")}
              </span>
            )}
          </FormDescription>
        </FormItem>
      )}
    />
  )
}
