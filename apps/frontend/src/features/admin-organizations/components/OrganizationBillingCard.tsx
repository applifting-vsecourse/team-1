import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

import type { BillingDetails } from "@/features/admin-organizations/api/adminOrganizations"

const address = ({ street, postalCode, city }: BillingDetails): string =>
  [street, [postalCode, city].filter(Boolean).join(" ")].filter(Boolean).join(", ")

/** The organization's billing details, read only: the organizers fill them in. */
// Figma (Design system v2): Správce · Detail organizace · fakturační údaje a vyúčtování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-81964 (360 px: 28404-82320)
// Figma (Design system v2): Správce · Detail organizace · chybí fakturační údaje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28405-55170 (360 px: 28405-55508)
export function OrganizationBillingCard({
  details,
  isMissing,
}: {
  details: BillingDetails
  isMissing: boolean
}) {
  const { t } = useTranslation("adminOrganizations")
  const isEmpty = Object.values(details).every((value) => value === null)
  const items = [
    { label: t("billingDetails.name"), value: details.name },
    { label: t("billingDetails.ico"), value: details.ico },
    { label: t("billingDetails.dic"), value: details.dic },
    { label: t("billingDetails.address"), value: address(details) || null },
  ]

  return (
    <Card className="gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg/6 font-semibold">{t("billingDetails.title")}</h2>
        {isMissing ? <Badge variant="warning">{t("billingDetails.missing")}</Badge> : null}
      </div>
      {isEmpty ? (
        <p className="text-sm text-muted-foreground">{t("billingDetails.hint")}</p>
      ) : (
        <dl className="grid gap-0 divide-y divide-border max-md:-mx-6 max-md:border-t max-md:border-border md:grid-cols-4 md:gap-4 md:divide-y-0">
          {items.map(({ label, value }) => (
            <div
              key={label}
              className="flex min-w-0 flex-col gap-1 max-md:px-6 max-md:py-3 max-md:first:pt-0 max-md:last:pb-0"
            >
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="wrap-anywhere">{value ?? "—"}</dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  )
}
