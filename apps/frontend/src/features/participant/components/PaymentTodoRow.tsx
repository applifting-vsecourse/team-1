import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { formatDateInAppZone } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { termTitle } from "@/lib/term-label"

import { TodoRow } from "@/features/participant/components/TodoRow"
import type { PaymentTask } from "@/features/participant/lib/payment-task"

/** The debt: what to pay and for which terms, the button jumps to the payment details. */
export function PaymentTodoRow({
  task,
  onShowPayment,
  variant,
}: {
  task: PaymentTask
  onShowPayment: () => void
  variant: "default" | "outline"
}) {
  const { t } = useTranslation("participant")
  const title = t("detail.tasks.pay", { amount: formatCzk(task.amountCzk) })
  return (
    <TodoRow
      title={title}
      description={[
        task.terms.map(termTitle).join(t("detail.tasks.and")),
        task.deadline ? t("list.dueOn", { date: formatDateInAppZone(task.deadline) }) : null,
      ]
        .filter(Boolean)
        .join(" · ")}
      action={
        <Button
          asChild
          size="sm"
          variant={variant}
        >
          <a
            href="#payments"
            aria-label={t("detail.tasks.arrangeLabel", { task: title })}
            onClick={onShowPayment}
          >
            {t("detail.tasks.arrange")}
          </a>
        </Button>
      }
    />
  )
}
