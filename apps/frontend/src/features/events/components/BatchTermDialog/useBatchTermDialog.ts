import { useState } from "react"

import { todayIsoInAppZone } from "@/lib/date-input"

import type { EventTerm, TermInput } from "@/features/events/api/terms"
import { useLaunchReschedule } from "@/features/events/hooks/useLaunchReschedule"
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
  const [isReviewing, setReviewing] = useState(false)
  const [isOnLaunch, setOnLaunch] = useState(false)
  const mutation = useBatchTermMutation(eventId)
  const isPending = mutation.isPending

  const { hasPeriod, count, isValidCount, termPeriods, firstPaymentPeriod } = planBatchTermDates({
    period,
    countText,
    isSeries,
    isFixedDateRequired: isPaymentDateFixed && !isPriceChange,
    today: todayIsoInAppZone(),
  })
  const launch = useLaunchReschedule({
    eventId,
    newTerms: isSeries ? termPeriods : [period],
    isEnabled: !isPriceChange && hasPeriod,
  })
  const isLaunchStep = isOnLaunch && launch.isNeeded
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
    if (isPending || invalidPrice || invalidPaymentDate || (!isPriceChange && !hasPeriod)) return
    const termInput = (dates: typeof period): TermInput => ({
      ...dates,
      name,
      priceCzk,
      ...(firstPaymentStart !== undefined &&
        dates.startsOn >= firstPaymentStart && { paymentDueOn }),
    })
    if (action.kind === "series") {
      if (!isValidCount) return
      if (!isReviewing) return setReviewing(true)
    }
    if (launch.isNeeded && !isLaunchStep) {
      launch.reset()
      mutation.reset()
      return setOnLaunch(true)
    }
    const newLaunch = isLaunchStep ? launch.check() : launch.chosen
    if (newLaunch === null) return
    const onError = (failure: Error) => {
      if (launch.reload(failure)) setOnLaunch(false)
    }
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
          { onSuccess: (ids) => onSaved(ids, 1), onError },
        )
        break
      case "series":
        mutation.mutate(
          { kind: "series", terms: termPeriods.map(termInput), ...newLaunch },
          { onSuccess: (ids) => onSaved(ids, count), onError },
        )
        break
    }
  }

  const goBack = () => {
    if (isLaunchStep) {
      launch.reset()
      mutation.reset()
      setOnLaunch(false)
    } else if (isReviewing) {
      mutation.reset()
      setSubmitted(false)
      setReviewing(false)
    } else {
      onClose()
    }
  }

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
    isReviewing,
    isPending,
    isValidCount,
    hasCountError,
    priceError,
    hasPeriodError,
    submit,
    goBack,
    launch: {
      ...launch,
      change: (field: "date" | "time", value: string) => {
        launch.change(field, value)
        mutation.reset()
      },
    },
    isLaunchStep,
    error: mutation.error,
  }
}

export type BatchTermState = ReturnType<typeof useBatchTermDialog>
