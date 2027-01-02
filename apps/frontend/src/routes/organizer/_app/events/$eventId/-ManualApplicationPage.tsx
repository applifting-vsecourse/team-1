import { useState } from "react"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { DialogStep } from "@/components/molecules/DialogStep"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"

import { useManualApplication } from "@/features/event-overview/components/ManualApplicationForm/hooks/useManualApplication"
import { ManualApplicationForm } from "@/features/event-overview/components/ManualApplicationForm/ManualApplicationForm"
import { ManualCapacityStep } from "@/features/event-overview/components/ManualApplicationForm/ManualCapacityStep"
import { ManualHeading } from "@/features/event-overview/components/ManualApplicationForm/ManualHeading"
import type { ManualTermOption } from "@/features/event-overview/lib/manual-application"

// Figma (Design system v2): #1562 Přidat přihlášku ručně: 2 kroky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28474-71052
// Krok 1: 28474-71055, 360 px 28474-71307, chyby 28474-71474 / 28474-71715
// Krok 2: 28474-71871, 360 px 28474-72083, bez termínu 28474-72214 / 28474-72421, návrat 28474-72852 / 28474-73065
// Potvrzení nad kapacitu: 28474-72547, 360 px 28474-72742
export function ManualApplicationPage({
  eventId,
  terms,
}: {
  eventId: string
  terms: ManualTermOption[]
}) {
  const { t } = useTranslation("eventOverview")
  const { form, occupancy, step, submit, goBack, isPending, error, capacity } =
    useManualApplication(eventId, terms)
  const [shouldShowAllTerms, setShouldShowAllTerms] = useState(false)
  if (occupancy.isPending) return <LoadingState />
  if (occupancy.isError) {
    return (
      <ErrorState
        title={t("manual.title")}
        error={occupancy.error}
        onRetry={() => {
          void occupancy.refetch()
        }}
      />
    )
  }
  return (
    <div className="flex flex-col gap-6">
      <Seo title={t("manual.title")} />
      <div className="flex flex-col gap-3">
        <ManualHeading isCapacity={step === "CAPACITY"} />
        {step === "CAPACITY" ? null : (
          <DialogStep
            step={step === "TERMS" ? 2 : 1}
            total={2}
            title={t(step === "TERMS" ? "manual.stepTerms" : "manual.stepParticipant")}
          />
        )}
      </div>
      {step === "CAPACITY" ? (
        <ManualCapacityStep
          {...capacity}
          isPending={isPending}
          isRefreshing={occupancy.isFetching}
          error={error}
        />
      ) : (
        <ManualApplicationForm
          form={form}
          eventId={eventId}
          terms={terms}
          isTermsStep={step === "TERMS"}
          shouldShowAllTerms={shouldShowAllTerms}
          onShowAllTermsChange={setShouldShowAllTerms}
          isPending={isPending}
          error={error}
          onSubmit={submit}
          onBack={goBack}
        />
      )}
    </div>
  )
}
