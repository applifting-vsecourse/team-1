import { useWatch, type Control } from "react-hook-form"
import { useTranslation } from "react-i18next"

import type { PublicEvent } from "@/features/application-form/api/publicEvent"
import { SubmissionAlert } from "@/features/application-form/components/ApplicationForm/SubmissionAlert"
import { SubmitButton } from "@/features/application-form/components/ApplicationForm/SubmitButton"
import { PriceBar } from "@/features/application-form/components/PriceBar/PriceBar"
import { PriceSummary } from "@/features/application-form/components/PriceSummary"
import { useIsWideLayout } from "@/features/application-form/hooks/useIsWideLayout"
import type {
  ApplicationFormDraft,
  ApplicationFormValues,
} from "@/features/application-form/lib/application-form-schema"
import { summarizeSelection } from "@/features/application-form/lib/selection-price"

type PricePanelProps = {
  control: Control<ApplicationFormDraft, unknown, ApplicationFormValues>
  terms: PublicEvent["terms"]
  isReview: boolean
  isSubmitting: boolean
  isDone?: boolean
  errorMessage?: string | null
  isRateLimited?: boolean
  isRegistrationPausedError?: boolean
}

/** The price of the selection with the primary action: beside the form, or a fixed bar below `lg`. */
export function PricePanel({
  control,
  terms,
  isReview,
  isSubmitting,
  isDone,
  errorMessage,
  isRateLimited,
  isRegistrationPausedError,
}: PricePanelProps) {
  const { t } = useTranslation("applicationForm")
  const isWide = useIsWideLayout()
  const participants = useWatch({ control, name: "participants" })
  const content = {
    ...summarizeSelection(terms, participants, (number) => t("form.participantTitle", { number })),
    // In the first step the paused registration has its own alert above the fields.
    alert:
      errorMessage && (!isRegistrationPausedError || isReview) ? (
        <SubmissionAlert
          message={errorMessage}
          isRateLimited={isRateLimited}
          isRegistrationPausedError={isRegistrationPausedError}
        />
      ) : null,
    action: (
      <SubmitButton
        key={isReview ? "send" : "review"}
        isReview={isReview}
        isSubmitting={isSubmitting}
        isDone={isDone}
      />
    ),
  }

  return isWide ? (
    <aside className="min-w-0 lg:sticky lg:top-24">
      <PriceSummary
        {...content}
        isReview={isReview}
      />
    </aside>
  ) : (
    <PriceBar {...content} />
  )
}
