import { useState } from "react"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"

import { useManualApplication } from "@/features/event-overview/components/ManualApplicationForm/hooks/useManualApplication"
import { ManualApplicationForm } from "@/features/event-overview/components/ManualApplicationForm/ManualApplicationForm"
import { ManualCapacityStep } from "@/features/event-overview/components/ManualApplicationForm/ManualCapacityStep"
import type { ManualTermOption } from "@/features/event-overview/lib/manual-application"

// Figma (Design system v2): #653 / Ruční přidání přihlášky / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27282-118060
// Figma (Design system v2): #653 / Ruční přidání přihlášky / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27282-118184
// Figma (Design system v2): #653 / Souhrn a vytvoření · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27282-118098
// Figma (Design system): #518 Individuální ubytování v ručním přidání · s požadavkem, desktop https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27190-3974 · mobil 360 px node-id=27190-4330 · bez požadavku, desktop node-id=27190-4151 · mobil node-id=27190-4448
export function ManualApplicationPage({
  eventId,
  terms,
}: {
  eventId: string
  terms: ManualTermOption[]
}) {
  const { t } = useTranslation("eventOverview")
  const { form, occupancy, step, submit, isPending, error, capacity } = useManualApplication(
    eventId,
    terms,
  )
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
          shouldShowAllTerms={shouldShowAllTerms}
          onShowAllTermsChange={setShouldShowAllTerms}
          isPending={isPending}
          error={error}
          onSubmit={submit}
        />
      )}
    </div>
  )
}
