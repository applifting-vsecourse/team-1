import type { Ref } from "react"
import { Check } from "lucide-react"
import { useTranslation } from "react-i18next"

import { BackButton } from "@/components/atoms/BackButton"

import { ApplicationSteps } from "@/features/application-form/components/ApplicationForm/ApplicationSteps"

/** The head of both steps: the way back from the review, the title, the steps and „draft saved“. */
export function FormHeading({
  eventName,
  headingRef,
  isReview,
  isSubmitting,
  isDraftSaved,
  onBackToEditing,
}: {
  eventName: string
  headingRef: Ref<HTMLHeadingElement>
  isReview: boolean
  isSubmitting: boolean
  isDraftSaved: boolean
  onBackToEditing: () => void
}) {
  const { t } = useTranslation("applicationForm")
  return (
    <>
      {isReview ? (
        <BackButton
          disabled={isSubmitting}
          onClick={onBackToEditing}
        >
          {t("review.backToEditing")}
        </BackButton>
      ) : null}
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="text-2xl font-bold tracking-tight outline-none md:text-3xl/10"
      >
        {isReview ? t("review.title") : t("form.heading", { event: eventName })}
      </h1>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <ApplicationSteps isReview={isReview} />
        {/* Always present, so the first save is announced (WCAG 4.1.3); it says it once, not per key. */}
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          {isDraftSaved && !isReview ? (
            <>
              <Check
                aria-hidden
                className="size-5 text-primary"
              />
              {t("form.draftSaved")}
            </>
          ) : null}
        </p>
      </div>
    </>
  )
}
