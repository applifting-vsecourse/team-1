import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { formatCzk } from "@/lib/money"

import type { OrganizationDetail } from "@/features/admin-organizations/api/adminOrganizations"

// Figma (Design system v2): Detail organizace · akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-71981 (360 px: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-72291)
export function OrganizationSummary({ organization }: { organization: OrganizationDetail }) {
  const { t } = useTranslation("adminFees")
  const { t: organizationText } = useTranslation("adminOrganizations")
  const cells = [
    {
      label: t("summary.events"),
      value: organization.eventCount,
      hint: t("summary.eventsHint", {
        count: organization.events.filter((event) => event.isFree).length,
      }),
    },
    {
      label: t("summary.participants"),
      value: organization.participants,
      hint: organizationText("confirmed"),
    },
    { label: t("summary.fee"), value: formatCzk(organization.feeCzk), hint: t("summary.feeHint") },
  ]

  return (
    <Card className="gap-0 py-0">
      <dl className="grid grid-cols-2 md:grid-cols-3">
        {cells.map(({ label, value, hint }) => (
          <div
            key={label}
            className="flex min-w-0 flex-col gap-1 p-4 even:border-l max-md:last:col-span-2 max-md:last:border-t md:p-5 md:not-first:border-l"
          >
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-2xl font-semibold tracking-tight tabular-nums">{value}</dd>
            <dd className="text-sm text-muted-foreground">{hint}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}
