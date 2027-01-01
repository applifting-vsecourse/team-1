import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { useEarlierSave } from "@/hooks/useEarlierSave"

import { ownMealsQueryOptions } from "@/features/meals/api/meals"
import { MealsForm } from "@/features/meals/components/ParticipantMeals/MealsForm"

/** The meal restrictions of the participant of one application: ticked options and allergies. */
// Figma (Design system v2): US-64 / Upravit stravování / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=20697-16009 (360 px: node-id=20697-16148)
export function ParticipantMeals({
  applicationId,
  onClose,
  onBack,
}: {
  applicationId: string
  onClose: () => Promise<void>
  onBack?: () => void
}) {
  const { t } = useTranslation("meals")
  const { data, isPending, error, refetch } = useQuery(ownMealsQueryOptions(applicationId))
  const isEarlierSaveRunning = useEarlierSave(ownMealsQueryOptions(applicationId).queryKey)

  if (isPending || isEarlierSaveRunning) return <LoadingState />
  // A failed background refetch keeps the form: its draft and a running save belong to it.
  if (!data) {
    return (
      <ErrorState
        title={t("own.pageTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  return (
    <MealsForm
      applicationId={applicationId}
      meals={data}
      onClose={onClose}
      onBack={onBack}
    />
  )
}
