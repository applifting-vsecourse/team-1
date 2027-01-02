import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { TaskCard } from "@/components/molecules/TaskCard"
import { Button } from "@/components/ui/button"
import { formatDateInAppZone } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { termTitle } from "@/lib/term-label"

import type { sortedPaymentReminders } from "@/features/participant/lib/payment-task"

export function PaymentReminderCard({
  reminder: { application, task },
  isPrimary = false,
}: {
  reminder: ReturnType<typeof sortedPaymentReminders>[number]
  isPrimary?: boolean
}) {
  const { t } = useTranslation("participant")
  return (
    <TaskCard
      role="note"
      className="md:flex-row md:items-center md:gap-4"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="font-semibold">
          {t("list.remainingAmount", { amount: formatCzk(task.amountCzk) })}
        </p>
        <p className="text-sm text-muted-foreground">
          {[
            `${application.firstName} ${application.lastName}`,
            ...task.terms.map(termTitle),
            task.deadline ? t("list.dueOn", { date: formatDateInAppZone(task.deadline) }) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <Button
        asChild
        variant={isPrimary ? "default" : "outline"}
        className="h-12 w-55 max-w-full"
      >
        <Link
          to={ROUTES.participant.application}
          params={{ applicationId: application.id }}
        >
          {t("list.paymentDetails")}
        </Link>
      </Button>
    </TaskCard>
  )
}
