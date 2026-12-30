import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Pencil } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

import { billingDetailsQueryOptions } from "@/features/organization-settings/api/billingDetails"
import { BillingDetailsForm } from "@/features/organization-settings/components/BillingDetailsForm"

/** Billing details of the organization: not filled in, being filled in, or saved (D-368). */
// Figma (Design system v2): Nastavení organizace · fakturační údaje nevyplněné · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28406-52189 (360 px: 28406-52305)
// Figma (Design system v2): Nastavení organizace · fakturační údaje uložené · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28406-52677 (360 px: 28406-52793)
export function BillingDetailsSection({ organizationId }: { organizationId: string }) {
  const { t } = useTranslation("organizationSettings")
  const { data, error, isPending, refetch } = useQuery(billingDetailsQueryOptions(organizationId))
  const [isEditing, setIsEditing] = useState(false)
  const isEmpty = data
    ? [data.name, data.ico, data.dic, data.street, data.postalCode, data.city].every(
        (value) => value === null,
      )
    : false

  const rows = data
    ? [
        { label: t("billing.fields.name"), value: data.name },
        { label: t("billing.fields.ico"), value: data.ico },
        { label: t("billing.fields.dic"), value: data.dic },
        {
          label: t("billing.fields.address"),
          value:
            [data.street, [data.postalCode, data.city].filter(Boolean).join(" ")]
              .filter(Boolean)
              .join(", ") || null,
        },
      ]
    : []

  return (
    <section
      aria-labelledby="billing-details-title"
      className="flex flex-col gap-3"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2
            id="billing-details-title"
            className="text-lg/6 font-semibold"
          >
            {t("billing.title")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("billing.hint")}</p>
        </div>
        {data && !isEmpty && !isEditing ? (
          <Button
            variant="outline"
            size="lg"
            className="h-12 shrink-0"
            onClick={() => setIsEditing(true)}
          >
            <Pencil aria-hidden />
            {t("billing.edit")}
          </Button>
        ) : null}
      </div>
      {isPending ? <LoadingState /> : null}
      {error ? (
        <ErrorState
          title={t("billing.loadFailed")}
          error={error}
          onRetry={() => void refetch()}
        />
      ) : null}
      {data && isEditing ? (
        <BillingDetailsForm
          organizationId={organizationId}
          details={data}
          onDone={() => setIsEditing(false)}
        />
      ) : null}
      {data && !isEditing && isEmpty ? (
        <Card className="w-fit flex-row items-center gap-3 p-6 max-sm:w-full max-sm:flex-col max-sm:items-stretch">
          <p className="text-muted-foreground">{t("billing.empty")}</p>
          <Button
            variant="outline"
            size="lg"
            className="h-12 sm:w-55"
            onClick={() => setIsEditing(true)}
          >
            {t("billing.fill")}
          </Button>
        </Card>
      ) : null}
      {data && !isEditing && !isEmpty ? (
        <Card className="gap-0 divide-y divide-border p-0">
          {rows.map(({ label, value }) => (
            <dl
              key={label}
              className="flex flex-col gap-1 px-6 py-4"
            >
              <dt>{label}</dt>
              <dd className="text-sm wrap-anywhere text-muted-foreground">
                {value ?? t("billing.notFilled")}
              </dd>
            </dl>
          ))}
        </Card>
      ) : null}
    </section>
  )
}
