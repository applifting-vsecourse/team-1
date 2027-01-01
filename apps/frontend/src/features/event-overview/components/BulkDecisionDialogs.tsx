import { useTranslation } from "react-i18next"

import { BulkDecisionDialog } from "@/features/event-overview/components/BulkDecisionDialog"
import { BulkEvaluateDialog } from "@/features/event-overview/components/BulkEvaluateDialog/BulkEvaluateDialog"
import type { BulkAction } from "@/features/event-overview/hooks/useApplicationSelection"
import { bulkEvaluationMessage } from "@/features/event-overview/lib/application-selection"

/** The dialog of the open bulk decision; `onDone` gets the message for the organizer. */
export function BulkDecisionDialogs({
  eventId,
  decision: { action, termId, applications },
  onClose,
  onDone,
}: {
  eventId: string
  decision: BulkAction
  onClose: () => void
  onDone: (title: string, description?: string) => void
}) {
  const { t } = useTranslation("eventOverview")
  if (action === "EVALUATE") {
    return (
      <BulkEvaluateDialog
        eventId={eventId}
        termId={termId}
        applications={applications}
        onClose={onClose}
        // Figma: Výsledek · část beze změny · desktop https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-22478 · mobile https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-22552
        onDone={(result) => {
          const { title, description } = bulkEvaluationMessage(result, t)
          onDone(title, description)
        }}
      />
    )
  }
  return (
    <BulkDecisionDialog
      eventId={eventId}
      termId={termId}
      applications={applications}
      onClose={onClose}
      onDone={({ changed, unchanged }) =>
        onDone(
          t("bulk.doneRejected", { count: changed }),
          unchanged > 0 ? t("bulk.doneUnchanged", { count: unchanged }) : undefined,
        )
      }
    />
  )
}
