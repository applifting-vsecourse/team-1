import { useId } from "react"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"

import { useRevealedMeals } from "@/features/meals/hooks/useRevealedMeals"

import { OrganizerMealEditorForm } from "./OrganizerMealEditorForm"

export function LoadedOrganizerMealEditorForm({
  eventId,
  applicationId,
  onClose,
  onSaving,
}: {
  eventId: string
  applicationId: string
  onClose: () => void
  onSaving: (isSaving: boolean) => void
}) {
  const { t } = useTranslation("meals")
  const editorId = useId()
  const { data, error, refetch } = useRevealedMeals(eventId, applicationId, {
    isEnabled: true,
    editorId,
  })
  if (error) {
    return (
      <ErrorState
        title={t("own.pageTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  if (!data) return <LoadingState />
  return (
    <OrganizerMealEditorForm
      eventId={eventId}
      meals={data}
      onClose={onClose}
      onSaving={onSaving}
    />
  )
}
