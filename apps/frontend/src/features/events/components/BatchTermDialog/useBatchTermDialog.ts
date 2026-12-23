import { useState } from "react"
import { addDays } from "date-fns"

import { isoToLocalDate, localDateToIso } from "@/lib/date-input"

import type { EventTerm } from "@/features/events/api/terms"
import { useBatchTermMutation } from "@/features/events/hooks/useTermMutations"
import {
  hasTermBegun,
  latestPaymentDate,
  paymentDateError,
  paymentDateErrorParams,
} from "@/features/events/lib/payment-date"
import { termPriceError } from "@/features/events/lib/term-price"

export type BatchTermAction =
  { kind: "series" } | { kind: "duplicate"; term: EventTerm } | { kind: "price"; termIds: string[] }

export const MAX_SERIES_COUNT = 100
const DAYS_PER_WEEK = 7

function shiftPeriod(period: { startsOn: string; endsOn: string }, days: number) {
  const startsOn = isoToLocalDate(period.startsOn)
  const endsOn = isoToLocalDate(period.endsOn)
  return {
    startsOn: startsOn ? localDateToIso(addDays(startsOn, days)) : "",
    endsOn: endsOn ? localDateToIso(addDays(endsOn, days)) : "",
  }
}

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
    source ? shiftPeriod(source, DAYS_PER_WEEK) : { startsOn: "", endsOn: "" },
  )
  const [paymentDueOn, setPaymentDueOn] = useState("")
  const [name, setName] = useState(source?.name ?? "")
  const [price, setPrice] = useState(source ? String(source.priceCzk) : "")
  const [countText, setCountText] = useState("1")
  const [shouldIncludeExtraBeds, setIncludeExtraBeds] = useState(false)
  const [hasSubmitted, setSubmitted] = useState(false)
  const [isReviewing, setReviewing] = useState(false)
  const mutation = useBatchTermMutation(eventId)
  const isPending = mutation.isPending

  const hasPeriod = Boolean(period.startsOn && period.endsOn)
  const priceCzk = Number(price)
  const invalidPrice = termPriceError(price)
  const count = Number(countText)
  const isValidCount = /^\d+$/.test(countText) && count >= 1 && count <= MAX_SERIES_COUNT
  const termPeriods =
    isSeries && isValidCount && hasPeriod
      ? Array.from({ length: count }, (_, index) => shiftPeriod(period, index * DAYS_PER_WEEK))
      : [period]
  const firstPaymentStart =
    isPaymentDateFixed && !isPriceChange
      ? termPeriods.find(({ startsOn }) => !hasTermBegun(startsOn))?.startsOn
      : undefined
  const hasCountError = hasSubmitted && !isValidCount
  const priceError = hasSubmitted ? invalidPrice : null
  const hasPeriodError = hasSubmitted && !hasPeriod
  const invalidPaymentDate =
    firstPaymentStart === undefined ? null : paymentDateError(paymentDueOn, firstPaymentStart)

  const submit = () => {
    setSubmitted(true)
    if (isPending || invalidPrice || invalidPaymentDate || (!isPriceChange && !hasPeriod)) return
    const details = { name, priceCzk }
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
              ...details,
              ...period,
              ...(firstPaymentStart !== undefined && { paymentDueOn }),
              includeExtraBeds: shouldIncludeExtraBeds,
            },
          },
          { onSuccess: (ids) => onSaved(ids, 1) },
        )
        break
      case "series":
        if (!isValidCount) return
        if (!isReviewing) {
          setReviewing(true)
          return
        }
        mutation.mutate(
          {
            kind: "series",
            terms: termPeriods.map((dates) => ({
              ...details,
              ...dates,
              ...(firstPaymentStart !== undefined &&
                dates.startsOn >= firstPaymentStart && { paymentDueOn }),
            })),
          },
          { onSuccess: (ids) => onSaved(ids, count) },
        )
        break
    }
  }

  const goBack = () => {
    if (isReviewing) {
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
    isPaymentDateRequired: firstPaymentStart !== undefined,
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
    error: mutation.error,
  }
}

export type BatchTermState = ReturnType<typeof useBatchTermDialog>
