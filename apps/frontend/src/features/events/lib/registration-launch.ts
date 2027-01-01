import type { OrganizerEvent } from "@/features/events/api/events"

export const REGISTRATION_SCHEDULE_ANCHOR = "registration-schedule"

export { registrationDate, registrationDateTime, pragueLaunchFields } from "@/lib/registration-time"

export function canLaunchNow(event: OrganizerEvent) {
  return event.missing.length === 0 && !event.allTermsStarted
}
