import { useRef, type BaseSyntheticEvent } from "react"
import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import type {
  ApplicationFormDraft,
  ApplicationFormValues,
} from "@/features/application-form/lib/application-form-schema"

export type SubmissionConflict = {
  duplicate: { participantIndex: number; termId: string; term: string } | null
}

/** The first press opens the review, the second one sends it; a refused send returns to the form. */
export function useApplicationSubmit({
  form,
  review,
  setReview,
  isDone,
  onReview,
  onSubmit,
  onInvalid,
}: {
  form: UseFormReturn<ApplicationFormDraft, unknown, ApplicationFormValues>
  review: ApplicationFormValues | null
  setReview: (values: ApplicationFormValues | null) => void
  isDone: boolean | undefined
  onReview: (() => void) | undefined
  onSubmit: (values: ApplicationFormValues) => void | Promise<void | SubmissionConflict>
  onInvalid: () => void
}) {
  const { t } = useTranslation("applicationForm")
  const isSending = useRef(false)

  return (submitEvent: BaseSyntheticEvent) =>
    form.handleSubmit(async (values) => {
      // A second press while the first is in flight must not create a second application.
      if (isSending.current || isDone) return
      if (!review) {
        onReview?.()
        setReview(values)
        return
      }
      isSending.current = true
      try {
        const conflict = await onSubmit(values)
        if (conflict) {
          const target = conflict.duplicate
          if (
            target &&
            values.participants[target.participantIndex]?.termIds.includes(target.termId)
          ) {
            form.setError(`participants.${target.participantIndex}.termIds`, {
              type: "duplicate",
              types: { termId: target.termId },
              message: t("form.errors.duplicateTerm", { term: target.term }),
            })
          }
          setReview(null)
          onInvalid()
        }
      } finally {
        isSending.current = false
      }
    }, onInvalid)(submitEvent)
}
