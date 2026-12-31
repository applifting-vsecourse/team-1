import { useMemo, useRef, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch, type Resolver } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { Form } from "@/components/ui/form"
import { focusFirstInvalidField } from "@/lib/focus-first-invalid"
import { cn } from "@/lib/utils"

import type { PublicEvent } from "@/features/application-form/api/publicEvent"
import { ClearFormDialog } from "@/features/application-form/components/ApplicationForm/ClearFormDialog"
import { DetailsStep } from "@/features/application-form/components/ApplicationForm/DetailsStep"
import { FormHeading } from "@/features/application-form/components/ApplicationForm/FormHeading"
import {
  useDraftAutosave,
  useRestoredDraft,
} from "@/features/application-form/components/ApplicationForm/hooks/useApplicationDraft"
import {
  useApplicationSubmit,
  type SubmissionConflict,
} from "@/features/application-form/components/ApplicationForm/hooks/useApplicationSubmit"
import { useInvalidSubmitFocus } from "@/features/application-form/components/ApplicationForm/hooks/useInvalidSubmitFocus"
import { useParticipantList } from "@/features/application-form/components/ApplicationForm/hooks/useParticipantList"
import { useReviewStep } from "@/features/application-form/components/ApplicationForm/hooks/useReviewStep"
import { countErrors } from "@/features/application-form/components/ApplicationForm/lib/count-errors"
import { SubmissionAlert } from "@/features/application-form/components/ApplicationForm/SubmissionAlert"
import { SubmitButton } from "@/features/application-form/components/ApplicationForm/SubmitButton"
import { ApplicationReview } from "@/features/application-form/components/ApplicationReview/ApplicationReview"
import { PriceBar } from "@/features/application-form/components/PriceBar/PriceBar"
import { PriceSummary } from "@/features/application-form/components/PriceSummary"
import { useIsWideLayout } from "@/features/application-form/hooks/useIsWideLayout"
import {
  clearApplicationDraft,
  emptyApplicationDraft,
} from "@/features/application-form/lib/application-draft"
import {
  createApplicationFormSchema,
  type ApplicationFormDraft,
  type ApplicationFormValues,
} from "@/features/application-form/lib/application-form-schema"
import { summarizeSelection } from "@/features/application-form/lib/selection-price"

// Figma (Design system): the form part of V07 / V07a (desktop) and M02 / M02a (360 px);
// errors M03, sending M04.
// https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15507-914 (mobile 15507-1033)
// Filled in, with the draft saved: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15506-66 (mobile 15506-172)
// Errors with the summary: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15506-544
// Review step with "Zpět k úpravám": https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15506-941 (mobile 15506-1081)
// Draft: „Koncept uložen“ 27443-16688 (mobile 27443-16716), „Začít znovu“ 27443-16693 (mobile 27443-16721)

// Figma (Design system v2): Přihláška · pozastaveno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-233448 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-233507
// Figma (Design system v2): Kontrola · odeslání při pozastavení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-233577 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-233632

type ApplicationFormProps = {
  event: PublicEvent
  /** The application link; the unsent form is kept in sessionStorage under it. Without it nothing is kept. */
  draftKey?: string
  /** Resolves when the submission is over; the button stays disabled until then. */
  onSubmit: (values: ApplicationFormValues) => void | Promise<void | SubmissionConflict>
  /** Already translated message of a failed submission. */
  errorMessage?: string | null
  /** The submission was refused by the rate limit: the message is a warning to try later, not an error. */
  isRateLimited?: boolean
  isRegistrationPausedError?: boolean
  onReview?: () => void
  /** The submission succeeded and the page is about to change. */
  isDone?: boolean
}

/** The public application: participants first, then the contact, consent and the one primary action. */
export function ApplicationForm({
  event,
  draftKey,
  onSubmit,
  errorMessage,
  isRateLimited,
  isRegistrationPausedError,
  onReview,
  isDone,
}: ApplicationFormProps) {
  const { t } = useTranslation("applicationForm")
  const schema = useMemo(() => createApplicationFormSchema(t), [t])
  const restoredDraft = useRestoredDraft(draftKey, event.terms)
  const [isClearing, setIsClearing] = useState(false)
  const form = useForm<ApplicationFormDraft, unknown, ApplicationFormValues>({
    // The schema is the stricter twin of the draft: it also demands a gender.
    resolver: zodResolver(schema) as Resolver<ApplicationFormDraft, unknown, ApplicationFormValues>,
    defaultValues: restoredDraft ?? emptyApplicationDraft(),
    // Our own handler below: it also reaches selects and checkbox tiles and clears the sticky header.
    shouldFocusError: false,
  })
  const formRef = useRef<HTMLFormElement>(null)
  const { invalidSubmitCount, reportInvalidSubmit } = useInvalidSubmitFocus(formRef)
  const { review, setReview, heading, edit, backToEditing } = useReviewStep(form.setFocus)
  const participantList = useParticipantList(form)

  const participants = useWatch({ control: form.control, name: "participants" })
  const { rows, totalCzk } = summarizeSelection(event.terms, participants, (number) =>
    t("form.participantTitle", { number }),
  )
  const isWide = useIsWideLayout()
  const { hasEntries, isDraftSaved } = useDraftAutosave({
    control: form.control,
    draftKey,
    isDone,
  })
  const submit = useApplicationSubmit({
    form,
    review,
    setReview,
    isDone,
    onReview,
    onSubmit,
    onInvalid: reportInvalidSubmit,
  })

  const clearForm = () => {
    participantList.forgetRemoved()
    form.reset(emptyApplicationDraft())
    if (draftKey) clearApplicationDraft(draftKey)
    setIsClearing(false)
  }

  const isSubmitting = (Boolean(review) && form.formState.isSubmitting) || Boolean(isDone)
  // Read on every render: the form state proxy only keeps the errors fresh once they are subscribed to.
  const { errors } = form.formState
  const errorCount = invalidSubmitCount > 0 ? countErrors(errors) : 0
  const submissionAlert =
    errorMessage && (!isRegistrationPausedError || review) ? (
      <SubmissionAlert
        message={errorMessage}
        isRateLimited={isRateLimited}
        isRegistrationPausedError={isRegistrationPausedError}
      />
    ) : null
  const submitButton = (
    <SubmitButton
      key={review ? "send" : "review"}
      isReview={Boolean(review)}
      isSubmitting={isSubmitting}
      isDone={isDone}
    />
  )

  return (
    <Form {...form}>
      <form
        ref={formRef}
        noValidate
        onSubmit={(submitEvent) => void submit(submitEvent)}
        // Below `lg` the fixed price bar sets `scroll-padding-bottom` on the page (global.css), so the
        // field that gets focus never ends up under it (WCAG 2.4.11).
        className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] [&_[data-slot=form-item]]:scroll-mt-24"
        data-invalid-submit={invalidSubmitCount > 0 || undefined}
        data-restored={restoredDraft ? true : undefined}
      >
        {/* The review step is denser (Figma 18923:4544 / 4624). */}
        <div className={cn("flex min-w-0 flex-col", review ? "gap-4" : "gap-6")}>
          <FormHeading
            eventName={event.name}
            headingRef={heading}
            isReview={Boolean(review)}
            isSubmitting={isSubmitting}
            isDraftSaved={isDraftSaved}
            onBackToEditing={backToEditing}
          />
          {review ? (
            <ApplicationReview
              values={review}
              terms={event.terms}
              onEdit={edit}
              isSubmitting={isSubmitting}
            />
          ) : (
            <DetailsStep
              event={event}
              participants={participantList}
              errorCount={errorCount}
              isSubmitting={isSubmitting}
              hasEntries={hasEntries}
              onGoToFirstError={() => {
                if (formRef.current) focusFirstInvalidField(formRef.current)
              }}
              onClear={() => setIsClearing(true)}
            />
          )}
        </div>
        {isWide ? (
          <aside className="min-w-0 lg:sticky lg:top-24">
            <PriceSummary
              rows={rows}
              totalCzk={totalCzk}
              isReview={Boolean(review)}
              alert={submissionAlert}
              action={submitButton}
            />
          </aside>
        ) : (
          <PriceBar
            rows={rows}
            totalCzk={totalCzk}
            alert={submissionAlert}
            action={submitButton}
          />
        )}
      </form>
      <ClearFormDialog
        isOpen={isClearing}
        onOpenChange={setIsClearing}
        onConfirm={clearForm}
        focusAfterClear={() => heading.current?.focus()}
      />
    </Form>
  )
}
