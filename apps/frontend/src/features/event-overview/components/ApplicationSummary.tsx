import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { useEventModules } from "@/lib/event-modules"
import { formatCzk } from "@/lib/money"

import type { PaymentApplication } from "@/features/event-overview/api/payments"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"

const ORDER = ["CONFIRMED", "WAITLISTED", "TO_EVALUATE", "CANCELLED", "ARCHIVED"] as const

/** The state of the application at a glance: terms by status and what is still owed. */
// Figma (Design system v2): Detail přihlášky · souhrn · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-13715 (360 px: node-id=28045-14278)
export function ApplicationSummary({
  terms,
  application,
}: {
  terms: TermStatusDetail[]
  application: PaymentApplication
}) {
  const { t } = useTranslation("eventOverview")
  const { payments: hasPayments } = useEventModules(application.eventId)
  const counts = ORDER.map((status) => ({
    status,
    count: terms.filter((term) => term.status === status).length,
  }))
    .filter(({ count }) => count > 0)
    .map(({ status, count }) => `${t(`termStatus.state.${status}`)}: ${count}`)
  return (
    <Card
      role="group"
      aria-label={t("detail.sections.terms")}
      className="flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-center sm:gap-4"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-semibold">{t("detail.summary.terms", { count: terms.length })}</span>
        <span className="text-muted-foreground">{counts.join(" · ")}</span>
      </div>
      {hasPayments && application.payableCzk > 0 ? (
        <span className="font-semibold tabular-nums">
          {t("detail.summary.debt", { amount: formatCzk(application.payableCzk) })}
        </span>
      ) : null}
    </Card>
  )
}
