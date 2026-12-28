import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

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

export function useBillingDetailsForm(
  organizationId: string,
  details: BillingDetails,
  onDone: () => void,
) {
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

  function field(key: keyof BillingDetailsInput) {
    return {
      id: `billing-${key}`,
      value: values[key],
      error: errorField === key ? mutation.error?.message : undefined,
      isReadOnly: mutation.isPending,
      onChange: (value: string) => {
        setValues((current) => ({ ...current, [key]: value }))
        mutation.reset()
      },
    }
  }

  return { field, generalError, isPending: mutation.isPending, submit: mutation.mutate }
}
