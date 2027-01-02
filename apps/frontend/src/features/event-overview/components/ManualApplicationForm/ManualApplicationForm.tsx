import type { FormEvent } from "react"

import { ManualParticipantStep } from "@/features/event-overview/components/ManualApplicationForm/ManualParticipantStep"
import { ManualTermsStep } from "@/features/event-overview/components/ManualApplicationForm/ManualTermsStep"
import type {
  ManualApplicationFormApi,
  ManualTermOption,
} from "@/features/event-overview/lib/manual-application"

export function ManualApplicationForm({
  form,
  eventId,
  terms,
  isTermsStep,
  shouldShowAllTerms,
  onShowAllTermsChange,
  isPending,
  error,
  onSubmit,
  onBack,
}: {
  form: ManualApplicationFormApi
  eventId: string
  terms: ManualTermOption[]
  isTermsStep: boolean
  /** Kept by the page, so the list stays unfolded after a return to the step with the terms. */
  shouldShowAllTerms: boolean
  onShowAllTermsChange: (shouldShow: boolean) => void
  isPending: boolean
  error: Error | null
  onSubmit: (event: FormEvent) => Promise<void>
  onBack: () => void
}) {
  return (
    <form
      onSubmit={(formEvent) => {
        if (isPending) formEvent.preventDefault()
        else void onSubmit(formEvent)
      }}
      className="flex min-w-0 flex-col gap-6"
      noValidate
    >
      {isTermsStep ? (
        <ManualTermsStep
          form={form}
          terms={terms}
          shouldShowAllTerms={shouldShowAllTerms}
          onShowAllTermsChange={onShowAllTermsChange}
          isPending={isPending}
          error={error}
          onBack={onBack}
        />
      ) : (
        <ManualParticipantStep
          form={form}
          eventId={eventId}
        />
      )}
    </form>
  )
}
