import { useTranslation } from "react-i18next"

import { formatCzk } from "@/lib/money"

import type { AfterPayment } from "@/features/event-overview/api/bankStatements"

/** What the payment does to the balance of the chosen term. */
export function AfterAssignment({ after }: { after: AfterPayment }) {
  const { t } = useTranslation("eventOverview")
  return (
    <div className="flex flex-col gap-1 border-t pt-4">
      <p className="font-medium">{t("payment.afterCorrection")}</p>
      <p>
        {after.overCzk > 0
          ? t("bankStatement.unmatchedList.afterSaveOver", {
              from: formatCzk(after.fromCzk),
              to: formatCzk(after.toCzk),
              over: formatCzk(after.overCzk),
            })
          : t("bankStatement.unmatchedList.afterSaveLine", {
              from: formatCzk(after.fromCzk),
              to: formatCzk(after.toCzk),
              rest: formatCzk(after.restCzk),
            })}
      </p>
    </div>
  )
}
