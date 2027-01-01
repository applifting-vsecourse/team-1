import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { useEarlierSave } from "@/hooks/useEarlierSave"

import { ownHealthQueryOptions } from "@/features/health/api/health"
import { HealthFields } from "@/features/health/components/HealthFields"

/**
 * The participant's health restriction: a note and the explicit consent with its processing.
 * Saving is possible only with the consent (an empty note, which removes the data, needs none).
 */
// Figma (Design system v2): Zdravotní omezení · dialog s formulářem · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-99278 (mobil: 28384-100543)
// Figma (Design system v2): US-68 / Před udělením souhlasu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21218-17181 (360 px: node-id=21218-17327)
// Figma (Design system v2): US-68 / Souhlas udělen · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21218-17423 (360 px: node-id=21218-17559)
export function ParticipantHealthForm({
  applicationId,
  onClose,
  onBack,
}: {
  applicationId: string
  onClose: () => Promise<void>
  onBack?: () => void
}) {
  const { t } = useTranslation("health")
  const { data, isPending, error, refetch } = useQuery(ownHealthQueryOptions(applicationId))
  const isEarlierSaveRunning = useEarlierSave(ownHealthQueryOptions(applicationId).queryKey)

  if (isPending || isEarlierSaveRunning) return <LoadingState />
  // A failed background refetch keeps the form: its draft and a running save belong to it.
  if (!data) {
    return (
      <ErrorState
        title={t("errorTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  return (
    <HealthFields
      applicationId={applicationId}
      health={data}
      onClose={onClose}
      onBack={onBack}
    />
  )
}
