import type { OrganizerEvent } from "@/features/events/api/events"

/** Events already in use keep their sections even if registrations have closed. */
export function isEventSetupIncomplete(event: OrganizerEvent) {
  return (
    !event.setupCompleted &&
    event.missing.length > 0 &&
    !event.allTermsStarted &&
    !event.hasApplications
  )
}
