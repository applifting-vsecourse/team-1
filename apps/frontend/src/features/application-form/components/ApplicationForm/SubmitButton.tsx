import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"

/** The one primary action of the step: continue to the review, then send. */
export function SubmitButton({
  isReview,
  isSubmitting,
  isDone,
}: {
  isReview: boolean
  isSubmitting: boolean
  isDone: boolean | undefined
}) {
  const { t } = useTranslation("applicationForm")
  return (
    <PendingButton
      type="submit"
      isPending={isSubmitting && !isDone}
      disabled={isDone}
      size="lg"
      className="w-full"
    >
      {t(isSubmitting ? "form.submitting" : isReview ? "form.submit" : "review.continue")}
    </PendingButton>
  )
}
