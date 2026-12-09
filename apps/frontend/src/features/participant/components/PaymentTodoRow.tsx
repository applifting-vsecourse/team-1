import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { formatDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { termTitle } from "@/lib/term-label"

import { TodoRow } from "@/features/participant/components/TodoRow"
import type { PaymentTask } from "@/features/participant/lib/payment-task"

/** The debt: what to pay and for which terms, the button jumps to the payment details. */
export function PaymentTodoRow({
  task,
  variant,
}: {
  task: PaymentTask
  variant: "default" | "outline"
}) {
  const { t } = useTranslation("participant")
  return (
    <TodoRow
      title={t("detail.tasks.pay", { amount: formatCzk(task.amountCzk) })}
      description={[
        task.terms.map(termTitle).join(t("detail.tasks.and")),
        task.deadline ? t("list.dueOn", { date: formatDate(task.deadline) }) : null,
      ]
        .filter(Boolean)
        .join(" · ")}
      action={
        <Button
          asChild
          size="lg"
          variant={variant}
        >
          <a href="#payments">{t("detail.tasks.paymentDetails")}</a>
        </Button>
      }
    />
  )
}
