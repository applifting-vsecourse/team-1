import type { FormEvent } from "react"
import { useTranslation } from "react-i18next"

import { ManualApplicantCard } from "@/features/event-overview/components/ManualApplicationForm/ManualApplicantCard"
import { ManualApplicationSummary } from "@/features/event-overview/components/ManualApplicationForm/ManualApplicationSummary"
import { ManualParticipantCard } from "@/features/event-overview/components/ManualApplicationForm/ManualParticipantCard"
import { ManualTermsCard } from "@/features/event-overview/components/ManualApplicationForm/ManualTermsCard"
import type {
  ManualApplicationFormApi,
  ManualTermOption,
} from "@/features/event-overview/lib/manual-application"

export function ManualApplicationForm({
  form,
  eventId,
  terms,
  shouldShowAllTerms,
  onShowAllTermsChange,
  isPending,
  error,
  onSubmit,
}: {
  form: ManualApplicationFormApi
  eventId: string
  terms: ManualTermOption[]
  /** Kept by the page, so the list stays unfolded after a return from the capacity step. */
  shouldShowAllTerms: boolean
  onShowAllTermsChange: (shouldShow: boolean) => void
  isPending: boolean
  error: Error | null
  onSubmit: (event: FormEvent) => Promise<void>
}) {
  const { t } = useTranslation("eventOverview")
  const { errors } = form.formState
  // Registered here, before the controlled fields inside the cards: the order of registration
  // decides which of the invalid fields gets the focus.
  const inputs = {
    firstName: form.register("firstName"),
    lastName: form.register("lastName"),
    pronouns: form.register("pronouns"),
    phone: form.register("phone"),
  }
  const emailInput = form.register("email")
  return (
    <>
      <h2 className="text-2xl font-bold tracking-tight">{t("manual.title")}</h2>
      <form
        onSubmit={(formEvent) => {
          if (isPending) formEvent.preventDefault()
          else void onSubmit(formEvent)
        }}
        className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start"
        noValidate
      >
        <div className="flex min-w-0 flex-col gap-6">
          <ManualParticipantCard
            form={form}
            errors={errors}
            inputs={inputs}
          />
          <ManualTermsCard
            form={form}
            errors={errors}
            terms={terms}
            isExpanded={shouldShowAllTerms}
            onExpandedChange={onShowAllTermsChange}
          />
          <ManualApplicantCard
            form={form}
            errors={errors}
            emailInput={emailInput}
          />
        </div>
        <ManualApplicationSummary
          form={form}
          eventId={eventId}
          terms={terms}
          isPending={isPending}
          error={error}
        />
      </form>
    </>
  )
}
