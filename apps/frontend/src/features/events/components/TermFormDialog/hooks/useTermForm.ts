import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useQuery } from "@tanstack/react-query"
import type { TFunction } from "i18next"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { isIsoDate } from "@/lib/date-input"
import { formatCzk } from "@/lib/money"

import { eventQueryOptions } from "@/features/events/api/events"
import type { EventTerm } from "@/features/events/api/terms"
import {
  haveDatesChanged,
  isLaunchTooLate,
  termStep,
} from "@/features/events/components/TermFormDialog/lib/term-step"
import { useCreateTerm, useUpdateTerm } from "@/features/events/hooks/useTermMutations"
import {
  hasTermBegun,
  paymentDateError,
  paymentDateErrorParams,
} from "@/features/events/lib/payment-date"
import {
  checkLaunchTime,
  nearestUpcomingTerm,
  pragueLaunchFields,
  type LaunchTimeError,
} from "@/features/events/lib/registration-launch"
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
  const [isOnSecondStep, setIsOnSecondStep] = useState(false)
  // Only a new term can force another launch time (D-387).
  const event = useQuery({ ...eventQueryOptions(eventId), enabled: !term })
  const [launch, setLaunch] = useState<{ date: string; time: string | null }>({
    date: "",
    time: null,
  })
  const [launchError, setLaunchError] = useState<LaunchTimeError | null>(null)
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
  const scheduled = event.data?.scheduledRegistrationAt
  const step = termStep(
    isPaymentDateFixed,
    term,
    startsOn,
    isOnSecondStep,
    isLaunchTooLate(event.data, startsOn),
  )
  // The planned time of day stays until the organizer types another one.
  const launchTime = launch.time ?? (scheduled ? pragueLaunchFields(new Date(scheduled)).time : "")
  const newTerm = { startsOn, endsOn }
  const launchTerms = [...(event.data?.terms ?? []), newTerm]
  const limitingTerm = nearestUpcomingTerm(launchTerms)
  const shouldWarnAboutStays = step !== "due" && haveDatesChanged(term, startsOn, endsOn)
  const due = useWatch({ control: form.control, name: "paymentDueOn" })
  const create = useCreateTerm(eventId)
  const update = useUpdateTerm(eventId, term?.id ?? "")
  const mutation = term ? update : create

  const onSubmit = (values: TermFormValues) => {
    if (step === "period") {
      if (term) form.setValue("paymentDueOn", "")
      setLaunch((previous) => ({ ...previous, date: "" }))
      setLaunchError(null)
      setIsOnSecondStep(true)
      return
    }
    if (step === "due" && paymentDateError(values.paymentDueOn, values.startsOn)) return
    const checked = step === "launch" ? checkLaunchTime(launch.date, launchTime, launchTerms) : null
    if (checked && "error" in checked) {
      setLaunchError(checked.error)
      return
    }
    mutation.mutate(
      {
        name: values.name,
        startsOn: values.startsOn,
        endsOn: values.endsOn,
        priceCzk: Number(values.priceCzk),
        ...((isPaymentDateRequired || step === "due") &&
          !hasTermBegun(values.startsOn) && { paymentDueOn: values.paymentDueOn }),
        ...(checked && { registrationAt: checked.scheduledFor }),
      },
      {
        onSuccess: (saved) => onSaved(term ? "edited" : "added", saved),
        // Somebody else may have scheduled the launch meanwhile; the next try then offers step two.
        onError: () => {
          if (!term) void event.refetch()
        },
      },
    )
  }

  function backToPeriod() {
    setIsOnSecondStep(false)
    mutation.reset()
  }

  return {
    form,
    step,
    startsOn,
    endsOn,
    due,
    launch: {
      date: launch.date,
      time: launchTime,
      scheduled,
      limitingTerm,
      isNewTerm: limitingTerm === newTerm,
      error: launchError,
      change: (field: "date" | "time", value: string) => {
        setLaunch((previous) => ({ ...previous, [field]: value }))
        setLaunchError(null)
        mutation.reset()
      },
    },
    shouldWarnAboutStays,
    backToPeriod,
    isPending: mutation.isPending,
    error: mutation.error,
    isSaveDisabled:
      (step === "due" && Boolean(paymentDateError(due, startsOn))) ||
      (step === "launch" && !launch.date),
    submit: form.handleSubmit(onSubmit),
  }
}
