import { api } from "@/lib/api-client"

export const REGISTRATION_PAUSE_NOTE_MAX_LENGTH = 500

export type RegistrationPauseAction = { isPaused: true; note?: string } | { isPaused: false }

export async function changeRegistrationPause(eventId: string, action: RegistrationPauseAction) {
  await api.put(`organizer/events/${encodeURIComponent(eventId)}/registration-pause`, {
    json: action,
  })
}
