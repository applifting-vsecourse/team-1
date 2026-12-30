import { useState, type FormEvent } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { todayIsoInAppZone } from "@/lib/date-input"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import {
  setPaymentPeriod,
  type OrganizerEvent,
  type PaymentPeriodInput,
} from "@/features/events/api/events"
import { latestPaymentDate, paymentDateError } from "@/features/events/lib/payment-date"
import { paymentPeriodDaysError } from "@/features/events/lib/payment-period-days"

export function usePaymentPeriodForm(event: OrganizerEvent) {
  const { t } = useTranslation("events")
  const queryClient = useQueryClient()
  const [isFixedDraft, setIsFixedDraft] = useState<boolean>()
  const [daysDraft, setDaysDraft] = useState<string>()
  const [dates, setDates] = useState<Record<string, string>>({})
  const [hasAttempted, setHasAttempted] = useState(false)
  const isFixed = isFixedDraft ?? event.isPaymentDateFixed
  const days = daysDraft ?? String(event.paymentPeriodDays)
  const mutation = useMutation({
    mutationFn: (input: PaymentPeriodInput) => setPaymentPeriod(event.id, input),
    onSuccess: async (updated) => {
      queryClient.setQueryData(eventKeys.detail(event.id), updated)
      clearDraft()
      notify.success(t("paymentPeriod.saved"))
      await queryClient.invalidateQueries({ queryKey: eventKeys.all() })
    },
  })

  const today = todayIsoInAppZone()
  const daysError = paymentPeriodDaysError(days)
  const fields = event.terms
    .filter((term) => term.startsOn > today)
    .map((term) => {
      const value = dates[term.id] ?? term.paymentDueOn ?? ""
      const error =
        event.isPaymentDateFixed && value === term.paymentDueOn
          ? null
          : paymentDateError(value, term.startsOn)
      return { term, value, error }
    })
  const isDirty =
    isFixed !== event.isPaymentDateFixed ||
    (isFixed
      ? fields.some(({ term, value }) => value !== (term.paymentDueOn ?? ""))
      : days !== String(event.paymentPeriodDays))

  function clearDraft() {
    setIsFixedDraft(undefined)
    setDaysDraft(undefined)
    setDates({})
    setHasAttempted(false)
  }

  return {
    days,
    shortened:
      isFixed || daysError
        ? []
        : fields.flatMap(({ term }) => {
            const deadline = latestPaymentDate(term.startsOn)
            if (!deadline) return []
            const daysLeft = (Date.parse(deadline) - Date.parse(today)) / 86_400_000
            return Number(days) > daysLeft ? [{ term, deadline }] : []
          }),
    daysError: hasAttempted ? daysError : null,
    isFixed,
    fields,
    isDirty,
    hasAttempted,
    mutation,
    changeMode: (isNextFixed: boolean) => {
      setIsFixedDraft(isNextFixed)
      setHasAttempted(false)
      mutation.reset()
    },
    changeDays: (value: string) => {
      setDaysDraft(value)
      mutation.reset()
    },
    changeDate: (termId: string, value: string) => {
      setDates((previous) => ({ ...previous, [termId]: value }))
      mutation.reset()
    },
    reset: () => {
      clearDraft()
      mutation.reset()
    },
    submit: (e: FormEvent) => {
      e.preventDefault()
      if (mutation.isPending || !isDirty) return
      setHasAttempted(true)
      if (isFixed && fields.every(({ error }) => !error)) {
        mutation.mutate({
          paymentDates: fields.map(({ term, value }) => ({ termId: term.id, paymentDueOn: value })),
        })
      } else if (!isFixed && !daysError) {
        mutation.mutate({ paymentPeriodDays: Number(days) })
      }
    },
  }
}
