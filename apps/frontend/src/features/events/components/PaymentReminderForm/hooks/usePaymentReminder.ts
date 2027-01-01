import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import type { OrganizerEvent } from "@/features/events/api/events"
import {
  automaticReminderPreviewQueryOptions,
  setAutomaticPaymentReminder,
  type AutomaticReminderPreview,
} from "@/features/events/api/paymentReminder"

/** The switch of the automatic reminder, saved by a button. */
export function usePaymentReminder(event: OrganizerEvent) {
  const { t } = useTranslation("events")
  const queryClient = useQueryClient()
  const [isDraftEnabled, setIsDraftEnabled] = useState<boolean | null>(null)
  const [preview, setPreview] = useState<AutomaticReminderPreview | null>(null)
  const isEnabled = isDraftEnabled ?? event.automaticPaymentReminder
  const isDirty = isEnabled !== event.automaticPaymentReminder

  const save = useMutation({
    mutationFn: (isOn: boolean) => setAutomaticPaymentReminder(event.id, isOn),
    onSuccess: async ({ sent }, isOn) => {
      // The draft is kept until the saved value is back: dropping it first showed the old value
      // for the moment the event was being reloaded and the switch flipped back and forth.
      await queryClient.invalidateQueries({ queryKey: eventKeys.all() })
      setPreview(null)
      setIsDraftEnabled(null)
      notify.success(
        t(isOn ? "paymentReminder.onTitle" : "paymentReminder.offTitle"),
        isOn && sent > 0 ? t("paymentReminder.onSent", { count: sent }) : undefined,
      )
    },
  })
  // Switching on asks first how many applications get the reminder at once, when any would.
  const check = useMutation({
    mutationFn: () => queryClient.fetchQuery(automaticReminderPreviewQueryOptions(event.id)),
    onSuccess: (result) => (result.rows.length > 0 ? setPreview(result) : save.mutate(true)),
  })
  const isBusy = save.isPending || check.isPending
  const submit = () => (isEnabled ? check.mutate() : save.mutate(false))

  const change = (isChecked: boolean) => {
    if (isBusy) return
    setIsDraftEnabled(isChecked === event.automaticPaymentReminder ? null : isChecked)
    save.reset()
    check.reset()
  }
  const revert = () => {
    setIsDraftEnabled(null)
    save.reset()
    check.reset()
  }

  return {
    isEnabled,
    isDirty,
    isBusy,
    preview,
    setPreview,
    save,
    check,
    submit,
    change,
    revert,
  }
}
