import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { formatCzk } from "@/lib/money"

import type { AdminFees } from "@/features/admin-fees/api/adminFees"
import { SummaryCell } from "@/features/admin-fees/components/SummaryCell"

/** Organizations, events, participants and the fee of the whole period. */
export function FeesSummary({ fees }: { fees: AdminFees }) {
  const { t } = useTranslation("adminFees")
  return (
    <Card className="grid grid-cols-2 gap-0 py-0 md:grid-cols-4">
      <SummaryCell
        label={t("summary.organizations")}
        value={String(fees.organizationCount)}
        hint={t("summary.organizationsHint")}
      />
      <SummaryCell
        label={t("summary.events")}
        value={String(fees.eventCount)}
        hint={t("summary.eventsHint", { count: fees.freeEventCount })}
      />
      <SummaryCell
        label={t("summary.participants")}
        value={String(fees.participants)}
        hint={t("summary.participantsHint")}
      />
      <SummaryCell
        label={t("summary.fee")}
        value={formatCzk(fees.feeCzk)}
        hint={t("summary.feeHint")}
      />
    </Card>
  )
}
