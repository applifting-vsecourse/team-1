import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import type { TFunction } from "i18next"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { isIsoDate } from "@/lib/date-input"
import { formatCzk } from "@/lib/money"

import type { EventTerm } from "@/features/events/api/terms"
import {
  haveDatesChanged,
  termStep,
} from "@/features/events/components/TermFormDialog/lib/term-step"
import { useCreateTerm, useUpdateTerm } from "@/features/events/hooks/useTermMutations"
import {
  hasTermBegun,
  paymentDateError,
  paymentDateErrorParams,
} from "@/features/events/lib/payment-date"
import { isWithinMaxTermLength } from "@/features/events/lib/term-length"
import { MAX_TERM_PRICE_CZK, termPriceError } from "@/features/events/lib/term-price"

const createSchema = (t: TFunction<"events">, isPaymentDateRequired: boolean) =>
  z
    .object({
      name: z.string().trim(),
      startsOn: z
        .string()
        .min(1, t("terms.form.fieldRequired"))
        .refine(isIsoDate, t("terms.form.dateFormat")),
      endsOn: z
        .string()
        .min(1, t("terms.form.fieldRequired"))
        .refine(isIsoDate, t("terms.form.dateFormat")),
      paymentDueOn: z.string(),
      priceCzk: z.string().superRefine((price, context) => {
        const error = termPriceError(price)
        if (error) {
          context.addIssue({
            code: "custom",
            message: t(error, { price: formatCzk(MAX_TERM_PRICE_CZK) }),
          })
        }
      }),
    })
    .superRefine((values, context) => {
      if (!isPaymentDateRequired || hasTermBegun(values.startsOn)) return
      const error = paymentDateError(values.paymentDueOn, values.startsOn)
      if (error) {
        context.addIssue({
          code: "custom",
          path: ["paymentDueOn"],
          message: t(error, paymentDateErrorParams(values.startsOn)),
        })
      }
    })
    .refine(
      (values) =>
        !isIsoDate(values.startsOn) ||
        !isIsoDate(values.endsOn) ||
        values.endsOn >= values.startsOn,
      {
        path: ["endsOn"],
        message: t("terms.form.endBeforeStart"),
      },
    )
    .refine(
      (values) =>
        !isIsoDate(values.startsOn) ||
        !isIsoDate(values.endsOn) ||
        values.endsOn < values.startsOn ||
        isWithinMaxTermLength(values.startsOn, values.endsOn),
      {
        path: ["endsOn"],
        message: t("terms.form.tooLong"),
      },
    )

export type TermFormValues = z.infer<ReturnType<typeof createSchema>>

export function useTermForm({
  eventId,
  term,
  isPaymentDateFixed,
  onSaved,
}: {
  eventId: string
  term: EventTerm | null
  isPaymentDateFixed: boolean
  onSaved: (kind: "edited" | "added", term: EventTerm) => void
}) {
  const { t } = useTranslation("events")
  const isPaymentDateRequired = isPaymentDateFixed && !term
  const [isChoosingDue, setIsChoosingDue] = useState(false)
  const schema = useMemo(() => createSchema(t, isPaymentDateRequired), [t, isPaymentDateRequired])
  const form = useForm<TermFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: term?.name ?? "",
      startsOn: term?.startsOn ?? "",
      endsOn: term?.endsOn ?? "",
      priceCzk: term ? String(term.priceCzk) : "",
      paymentDueOn: "",
    },
  })
  const [startsOn, endsOn] = useWatch({ control: form.control, name: ["startsOn", "endsOn"] })
  const step = termStep(isPaymentDateFixed, term, startsOn, isChoosingDue)
  const shouldWarnAboutStays = step !== "due" && haveDatesChanged(term, startsOn, endsOn)
  const due = useWatch({ control: form.control, name: "paymentDueOn" })
  const create = useCreateTerm(eventId)
  const update = useUpdateTerm(eventId, term?.id ?? "")
  const mutation = term ? update : create

  const onSubmit = (values: TermFormValues) => {
    if (step === "period") {
      form.setValue("paymentDueOn", "")
      setIsChoosingDue(true)
      return
    }
    if (step === "due" && paymentDateError(values.paymentDueOn, values.startsOn)) return
    mutation.mutate(
      {
        name: values.name,
        startsOn: values.startsOn,
        endsOn: values.endsOn,
        priceCzk: Number(values.priceCzk),
        ...((isPaymentDateRequired || step === "due") &&
          !hasTermBegun(values.startsOn) && { paymentDueOn: values.paymentDueOn }),
      },
      { onSuccess: (saved) => onSaved(term ? "edited" : "added", saved) },
    )
  }

  function backToPeriod() {
    setIsChoosingDue(false)
    mutation.reset()
  }

  return {
    form,
    step,
    startsOn,
    endsOn,
    due,
    shouldWarnAboutStays,
    backToPeriod,
    isPending: mutation.isPending,
    error: mutation.error,
    isSaveDisabled: step === "due" && Boolean(paymentDateError(due, startsOn)),
    submit: form.handleSubmit(onSubmit),
  }
}
