import { useState, type FormEvent } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import {
  CANCELLATION_TERMS_MAX_LENGTH,
  setCancellationTerms,
  type OrganizerEvent,
} from "@/features/events/api/events"

export function useCancellationTermsForm(event: OrganizerEvent) {
  const { t } = useTranslation("events")
  const queryClient = useQueryClient()
  const [text, setText] = useState(event.cancellationTerms ?? "")
  const [hasAttempted, setHasAttempted] = useState(false)
  const normalized = text.trim()
  const isTooLong = normalized.length > CANCELLATION_TERMS_MAX_LENGTH
  const validationMessage = isTooLong
    ? t("cancellationTerms.tooLong", { max: CANCELLATION_TERMS_MAX_LENGTH })
    : hasAttempted && !normalized
      ? t("cancellationTerms.required")
      : null
  const detailKey = eventKeys.detail(event.id)
  const mutation = useMutation({
    mutationFn: (terms: string) => setCancellationTerms(event.id, terms),
    onSuccess: async (saved) => {
      queryClient.setQueryData(detailKey, saved)
      setText(saved.cancellationTerms ?? "")
      setHasAttempted(false)
      await queryClient.invalidateQueries({ queryKey: eventKeys.all() })
      notify.success(t("cancellationTerms.saved"))
    },
  })

  const submit = (submission: FormEvent) => {
    submission.preventDefault()
    setHasAttempted(true)
    if (!normalized || isTooLong || mutation.isPending) return
    mutation.mutate(normalized)
  }

  const updateText = (value: string) => {
    setText(value)
    if (mutation.isError) mutation.reset()
  }

  const discard = () => {
    setText(event.cancellationTerms ?? "")
    setHasAttempted(false)
    mutation.reset()
  }

  return {
    text,
    length: normalized.length,
    validationMessage,
    isPending: mutation.isPending,
    saveError: mutation.error,
    mayDiscard: text !== (event.cancellationTerms ?? "") && !mutation.isPending,
    updateText,
    discard,
    submit,
  }
}
