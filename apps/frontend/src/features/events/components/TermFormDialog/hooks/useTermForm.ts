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
  termSteps,
} from "@/features/events/components/TermFormDialog/lib/term-step"
import { launchTimeError, useLaunchReschedule } from "@/features/events/hooks/useLaunchReschedule"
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
  const [stepIndex, setStepIndex] = useState(0)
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
  const launch = useLaunchReschedule({
    eventId,
    newTerms: [{ startsOn, endsOn }],
    movedTerm: term ?? undefined,
    isEnabled:
      !term ||
      (isIsoDate(startsOn) &&
        (startsOn < term.startsOn ||
          hasTermBegun(term.startsOn) ||
          (isPaymentDateFixed && startsOn !== term.startsOn))),
  })
  // The dialog holds the term as it was opened; somebody else may have changed it since.
  const current = launch.currentTerm ?? term
  const steps = termSteps(isPaymentDateFixed, current, startsOn, launch.isNeeded, launch.today)
  const index = Math.min(stepIndex, steps.length - 1)
  const step = steps[index]!
  // A reload can take a step away; when it comes back, the organizer has to walk to it again.
  if (index !== stepIndex) setStepIndex(index)
  const shouldWarnAboutStays =
    step !== "due" && step !== "launch" && haveDatesChanged(current, startsOn, endsOn)
  const due = useWatch({ control: form.control, name: "paymentDueOn" })
  const create = useCreateTerm(eventId)
  const update = useUpdateTerm(eventId, term?.id ?? "")
  const mutation = term ? update : create
  const [isSentFromLaunch, setSentFromLaunch] = useState(false)

  const onSubmit = (values: TermFormValues) => {
    // A new period asks for the due date anew, so no earlier choice stays picked.
    const isLeavingPeriod = step === "period" && Boolean(term)
    if (isLeavingPeriod) form.setValue("paymentDueOn", "")
    if (
      !isLeavingPeriod &&
      steps.includes("due") &&
      paymentDateError(values.paymentDueOn, values.startsOn)
    ) {
      // The day can pass over midnight while a later step is open.
      if (step === "launch") launch.reset()
      setStepIndex(steps.indexOf("due"))
      return
    }
    if (index < steps.length - 1) {
      if (steps[index + 1] === "launch") launch.reset()
      setStepIndex(index + 1)
      return
    }
    const newLaunch = step === "launch" ? launch.check() : launch.chosen
    if (newLaunch === null) return
    setSentFromLaunch(step === "launch")
    mutation.mutate(
      {
        name: values.name,
        startsOn: values.startsOn,
        endsOn: values.endsOn,
        priceCzk: Number(values.priceCzk),
        ...((isPaymentDateRequired || steps.includes("due")) &&
          !hasTermBegun(values.startsOn) && { paymentDueOn: values.paymentDueOn }),
        ...newLaunch,
      },
      {
        onSuccess: (saved) => onSaved(term ? "edited" : "added", saved),
        onError: (failure) => launch.reload(failure),
      },
    )
  }

  function goBack() {
    // A reload can insert the due step after the organizer has already chosen a launch day.
    launch.reset()
    setStepIndex(index - 1)
    mutation.reset()
  }

  // A time rejected on the launch step belongs to its field, also once the step is gone.
  const timeError = isSentFromLaunch ? launchTimeError(mutation.error) : null

  return {
    form,
    step,
    startsOn,
    endsOn,
    due,
    previousDue: current?.paymentDueOn,
    stepNumber: index + 1,
    stepTotal: steps.length,
    launch: {
      ...launch,
      error: launch.error ?? timeError,
      change: (field: "date" | "time", value: string) => {
        launch.change(field, value)
        mutation.reset()
      },
    },
    shouldWarnAboutStays,
    goBack,
    isPending: mutation.isPending,
    error: timeError ? null : mutation.error,
    isSaveDisabled:
      (step === "due" && Boolean(paymentDateError(due, startsOn))) ||
      (step === "launch" && !launch.date),
    // The payment date is checked again on later steps, where it has no field to say why.
    submit: form.handleSubmit(onSubmit, () => {
      if (step === "launch") launch.reset()
      setStepIndex(0)
      mutation.reset()
    }),
  }
}
