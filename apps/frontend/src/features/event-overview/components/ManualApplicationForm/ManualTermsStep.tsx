import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"

import { ManualApplicationSummary } from "@/features/event-overview/components/ManualApplicationForm/ManualApplicationSummary"
import { ManualSaveError } from "@/features/event-overview/components/ManualApplicationForm/ManualSaveError"
import { ManualStepActions } from "@/features/event-overview/components/ManualApplicationForm/ManualStepActions"
import { ManualTermsCard } from "@/features/event-overview/components/ManualApplicationForm/ManualTermsCard"
import type {
  ManualApplicationFormApi,
  ManualTermOption,
} from "@/features/event-overview/lib/manual-application"

// Figma (Design system v2): #1562 / Krok 2 ze 2 Termíny a souhrn / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28474-71871 · Mobil node-id=28474-72083
// Není vybraný termín · Desktop node-id=28474-72214 · Mobil node-id=28474-72421
/** Step 2: the terms with their status, the summary and the save. */
export function ManualTermsStep({
  form,
  terms,
  shouldShowAllTerms,
  onShowAllTermsChange,
  isPending,
  error,
  onBack,
}: {
  form: ManualApplicationFormApi
  terms: ManualTermOption[]
  shouldShowAllTerms: boolean
  onShowAllTermsChange: (shouldShow: boolean) => void
  isPending: boolean
  error: Error | null
  onBack: () => void
}) {
  const { t } = useTranslation(["eventOverview", "common"])
  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <ManualTermsCard
          form={form}
          errors={form.formState.errors}
          terms={terms}
          isExpanded={shouldShowAllTerms}
          onExpandedChange={onShowAllTermsChange}
        />
        <ManualApplicationSummary
          form={form}
          terms={terms}
        />
      </div>
      <ManualSaveError error={error} />
      <ManualStepActions>
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={isPending}
          onClick={onBack}
        >
          {t("dialogStep.back", { ns: "common" })}
        </Button>
        <PendingButton
          type="submit"
          size="lg"
          isPending={isPending}
        >
          {isPending ? t("state.saving", { ns: "common" }) : t("manual.create")}
        </PendingButton>
      </ManualStepActions>
    </>
  )
}
