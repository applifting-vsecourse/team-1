import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { apiErrorCode } from "@/lib/api-client"
import { notify } from "@/lib/notify"

import {
  billingDetailsKeys,
  saveBillingDetails,
  type BillingDetails,
  type BillingDetailsInput,
} from "@/features/organization-settings/api/billingDetails"

const FIELD_OF_ERROR: Record<string, keyof BillingDetailsInput> = {
  BILLING_ICO_INVALID: "ico",
  BILLING_DIC_INVALID: "dic",
  BILLING_POSTAL_CODE_INVALID: "postalCode",
}

const toInput = (details: BillingDetails): Record<keyof BillingDetailsInput, string> => ({
  name: details.name ?? "",
  ico: details.ico ?? "",
  dic: details.dic ?? "",
  street: details.street ?? "",
  postalCode: details.postalCode ?? "",
  city: details.city ?? "",
})

/** The editable billing details; the format error of the server shows under its own field. */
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
  const client = useQueryClient()
  const [values, setValues] = useState(toInput(details))
  const mutation = useMutation({
    mutationFn: () =>
      saveBillingDetails(
        organizationId,
        Object.fromEntries(
          Object.entries(values).map(([key, value]) => [key, value.trim() || null]),
        ) as BillingDetailsInput,
      ),
    onSuccess: (saved) => {
      client.setQueryData(billingDetailsKeys.detail(organizationId), saved)
      notify.success(t("billing.saved"))
      onDone()
    },
  })
  const code = apiErrorCode(mutation.error)
  const errorField = code ? FIELD_OF_ERROR[code] : undefined
  // Anything but a format error has no field to sit under.
  const generalError = mutation.error && !errorField ? mutation.error.message : null

  const field = (
    key: keyof BillingDetailsInput,
    label: string,
    props: { placeholder?: string; className?: string } = {},
  ) => (
    <div className={`flex flex-col gap-2 ${props.className ?? ""}`}>
      <Label htmlFor={`billing-${key}`}>{label}</Label>
      <Input
        id={`billing-${key}`}
        value={values[key]}
        placeholder={props.placeholder}
        readOnly={mutation.isPending}
        aria-invalid={errorField === key}
        aria-describedby={errorField === key ? `billing-${key}-error` : undefined}
        onChange={(event) => {
          setValues({ ...values, [key]: event.target.value })
          mutation.reset()
        }}
      />
      {errorField === key ? (
        <p
          id={`billing-${key}-error`}
          role="alert"
          className="text-sm text-field-error"
        >
          {mutation.error?.message}
        </p>
      ) : null}
    </div>
  )

  return (
    <Card className="max-w-196 p-6">
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          if (!mutation.isPending) mutation.mutate()
        }}
      >
        {field("name", t("billing.fields.name"))}
        <div className="grid gap-5 sm:grid-cols-2">
          {field("ico", t("billing.fields.ico"))}
          {field("dic", t("billing.fields.dic"), {
            placeholder: t("billing.fields.dicPlaceholder"),
          })}
        </div>
        {field("street", t("billing.fields.street"))}
        <div className="grid gap-5 sm:grid-cols-[10rem_1fr]">
          {field("postalCode", t("billing.fields.postalCode"))}
          {field("city", t("billing.fields.city"))}
        </div>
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
            isPending={mutation.isPending}
          >
            {t("billing.save")}
          </PendingButton>
          <Button
            type="button"
            variant="ghost"
            size="lg"
            className="h-12"
            disabled={mutation.isPending}
            onClick={onDone}
          >
            {t("billing.cancel")}
          </Button>
        </div>
      </form>
    </Card>
  )
}
