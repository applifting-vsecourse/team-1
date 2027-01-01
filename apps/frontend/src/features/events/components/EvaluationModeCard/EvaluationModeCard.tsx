import type { OrganizerEvent } from "@/features/events/api/events"

import { ChooseMode } from "./ChooseMode"
import { LockedMode } from "./LockedMode"

/** How the applications are evaluated: a choice until the first one arrives, then locked. */
export function EvaluationModeCard({ event }: { event: OrganizerEvent }) {
  return event.evaluationModeLocked ? (
    <LockedMode mode={event.evaluationMode} />
  ) : (
    <ChooseMode
      eventId={event.id}
      saved={event.evaluationModePending ? null : event.evaluationMode}
    />
  )
}
