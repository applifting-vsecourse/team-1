import { useState } from "react"

import type { EventTerm, TermInput } from "@/features/events/api/terms"
import { batchTermSteps } from "@/features/events/components/BatchTermDialog/lib/batch-term-step"
import { launchTimeError, useLaunchReschedule } from "@/features/events/hooks/useLaunchReschedule"
import { usePragueToday } from "@/features/events/hooks/usePragueToday"
import { useBatchTermMutation } from "@/features/events/hooks/useTermMutations"
import { planBatchTermDates, shiftTermPeriodByWeeks } from "@/features/events/lib/batch-term-dates"
import {
  latestPaymentDate,
  paymentDateError,
  paymentDateErrorParams,
} from "@/features/events/lib/payment-date"
import { termPriceError } from "@/features/events/lib/term-price"

export type BatchTermAction =
  { kind: "series" } | { kind: "duplicate"; term: EventTerm } | { kind: "price"; termIds: string[] }

export type BatchTermDialogProps = {
  action: BatchTermAction
  eventId: string
  isPaymentDateFixed: boolean
  onClose: () => void
  onSaved: (termIds: string[], count: number) => void
}

export function useBatchTermDialog({
  action,
  eventId,
  isPaymentDateFixed,
  onSaved,
  onClose,
}: BatchTermDialogProps) {
  const source = action.kind === "duplicate" ? action.term : undefined
  const isSeries = action.kind === "series"
  const isPriceChange = action.kind === "price"
  const [period, setPeriod] = useState(() =>
    source ? shiftTermPeriodByWeeks(source, 1) : { startsOn: "", endsOn: "" },
  )
  const [paymentDueOn, setPaymentDueOn] = useState("")
  const [name, setName] = useState(source?.name ?? "")
  const [price, setPrice] = useState(source ? String(source.priceCzk) : "")
  const [countText, setCountText] = useState("1")
  const [shouldIncludeExtraBeds, setIncludeExtraBeds] = useState(false)
  const [hasSubmitted, setSubmitted] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)
  const mutation = useBatchTermMutation(eventId)
  const isPending = mutation.isPending
  const [isSentFromLaunch, setSentFromLaunch] = useState(false)

  const today = usePragueToday()
  const { hasPeriod, count, isValidCount, termPeriods, firstPaymentPeriod } = planBatchTermDates({
    period,
    countText,
    isSeries,
    isFixedDateRequired: isPaymentDateFixed && !isPriceChange,
    today,
  })
  const launch = useLaunchReschedule({
    eventId,
    newTerms: isSeries ? termPeriods : [period],
    isEnabled: !isPriceChange && hasPeriod,
  })
  const steps = batchTermSteps(action.kind, launch.isNeeded)
  const index = Math.min(stepIndex, steps.length - 1)
  const step = steps[index]!
  // A reload can take a step away; when it comes back, the organizer has to walk to it again.
  if (index !== stepIndex) setStepIndex(index)
  const isLaunchStep = step === "launch"
  const firstPaymentStart = firstPaymentPeriod?.startsOn
  const priceCzk = Number(price)
  const invalidPrice = termPriceError(price)
  const hasCountError = hasSubmitted && !isValidCount
  const priceError = hasSubmitted ? invalidPrice : null
  const hasPeriodError = hasSubmitted && !hasPeriod
  const invalidPaymentDate =
    firstPaymentStart === undefined ? null : paymentDateError(paymentDueOn, firstPaymentStart)

  const submit = () => {
    setSubmitted(true)
    if (isPending || invalidPrice || (!isPriceChange && !hasPeriod)) return
    if (invalidPaymentDate) {
      // The day can pass over midnight on the launch step, which cannot say what is wrong.
      if (isLaunchStep) {
        launch.reset()
        mutation.reset()
        setStepIndex(index - 1)
      }
      return
    }
    const termInput = (dates: typeof period): TermInput => ({
      ...dates,
      name,
      priceCzk,
      ...(firstPaymentStart !== undefined &&
        dates.startsOn >= firstPaymentStart && { paymentDueOn }),
    })
    if (isSeries && !isValidCount) return
    if (index < steps.length - 1) {
      if (steps[index + 1] === "launch") {
        launch.reset()
        mutation.reset()
      }
      return setStepIndex(index + 1)
    }
    const newLaunch = isLaunchStep ? launch.check() : launch.chosen
    if (newLaunch === null) return
    setSentFromLaunch(isLaunchStep)
    switch (action.kind) {
      case "price":
        if (action.termIds.length === 0) return
        mutation.mutate(
          { kind: "price", termIds: action.termIds, priceCzk },
          { onSuccess: (ids) => onSaved(ids, ids.length) },
        )
        break
      case "duplicate":
        mutation.mutate(
          {
            kind: "duplicate",
            termId: action.term.id,
            input: {
              ...termInput(period),
              ...newLaunch,
              includeExtraBeds: shouldIncludeExtraBeds,
            },
          },
          { onSuccess: (ids) => onSaved(ids, 1), onError: (failure) => launch.reload(failure) },
        )
        break
      case "series":
        mutation.mutate(
          { kind: "series", terms: termPeriods.map(termInput), ...newLaunch },
          { onSuccess: (ids) => onSaved(ids, count), onError: (failure) => launch.reload(failure) },
        )
        break
    }
  }

  const goBack = () => {
    if (index === 0) return onClose()
    if (isLaunchStep) launch.reset()
    else setSubmitted(false)
    mutation.reset()
    setStepIndex(index - 1)
  }

  // A time rejected on the launch step belongs to its field, also once the step is gone.
  const timeError = isSentFromLaunch ? launchTimeError(mutation.error) : null

  return {
    source,
    isSeries,
    isPriceChange,
    period,
    setPeriod,
    firstPaymentPeriod,
    latestPaymentDate: latestPaymentDate(firstPaymentStart ?? ""),
    paymentDueOn,
    setPaymentDueOn,
    paymentDateError: hasSubmitted ? invalidPaymentDate : null,
    paymentDateErrorParams: paymentDateErrorParams(firstPaymentStart ?? ""),
    name,
    setName,
    price,
    priceCzk,
    setPrice,
    countText,
    setCountText,
    count,
    seriesPeriods: termPeriods,
    shouldIncludeExtraBeds,
    setIncludeExtraBeds,
    step,
    stepNumber: index + 1,
    stepTotal: steps.length,
    isPending,
    isValidCount,
    hasCountError,
    priceError,
    hasPeriodError,
    submit,
    goBack,
    launch: {
      ...launch,
      error: launch.error ?? timeError,
      change: (field: "date" | "time", value: string) => {
        launch.change(field, value)
        mutation.reset()
      },
    },
    error: timeError ? null : mutation.error,
  }
}

export type BatchTermState = ReturnType<typeof useBatchTermDialog>
