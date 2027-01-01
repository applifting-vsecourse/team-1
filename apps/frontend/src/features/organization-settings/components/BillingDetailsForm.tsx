import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

import type { BillingDetails } from "@/features/organization-settings/api/billingDetails"
import { BillingField } from "@/features/organization-settings/components/BillingField"
import { useBillingDetailsForm } from "@/features/organization-settings/hooks/useBillingDetailsForm"

/** The editable billing details; an error shows under its own field. */
// Figma (Design system v2): Nastavení organizace · vyplňování, chyba IČO · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28406-52395 (360 px: 28406-52511)
export function BillingDetailsForm({
  organizationId,
  details,
  onDone,
}: {
  organizationId: string
  details: BillingDetails
  onDone: () => void
}) {
  const { t } = useTranslation("organizationSettings")
  const { field, generalError, isPending, submit } = useBillingDetailsForm(
    organizationId,
    details,
    onDone,
  )
  return (
    <Card className="p-6">
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          if (!isPending) submit()
        }}
      >
        <BillingField
          {...field("name")}
          label={t("billing.fields.name")}
          placeholder={t("billing.fields.namePlaceholder")}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <BillingField
            {...field("ico")}
            label={t("billing.fields.ico")}
            placeholder={t("billing.fields.icoPlaceholder")}
          />
          <BillingField
            {...field("dic")}
            label={t("billing.fields.dic")}
            placeholder={t("billing.fields.dicPlaceholder")}
          />
        </div>
        <BillingField
          {...field("street")}
          label={t("billing.fields.street")}
          placeholder={t("billing.fields.streetPlaceholder")}
        />
        <div className="grid gap-5 sm:grid-cols-[10rem_1fr]">
          <BillingField
            {...field("postalCode")}
            label={t("billing.fields.postalCode")}
            placeholder={t("billing.fields.postalCodePlaceholder")}
          />
          <BillingField
            {...field("city")}
            label={t("billing.fields.city")}
            placeholder={t("billing.fields.cityPlaceholder")}
          />
        </div>
        <p className="text-sm text-muted-foreground">{t("billing.requiredNote")}</p>
        {generalError ? (
          <p
            role="alert"
            className="text-sm text-field-error"
          >
            {generalError}
          </p>
        ) : null}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <PendingButton
            type="submit"
            size="lg"
            className="h-12 sm:w-55"
            isPending={isPending}
          >
            {t("billing.save")}
          </PendingButton>
          <Button
            type="button"
            variant="ghost"
            size="lg"
            className="h-12"
            disabled={isPending}
            onClick={onDone}
          >
            {t("billing.cancel")}
          </Button>
        </div>
      </form>
    </Card>
  )
}
