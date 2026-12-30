import { api } from "@/lib/api-client"

import { organizerEventSchema } from "@/features/events/api/events"

export type RegistrationLaunchAction = { launchNow: true } | { scheduledFor: string | null }

export async function changeRegistrationLaunch(eventId: string, action: RegistrationLaunchAction) {
  const path = `organizer/events/${encodeURIComponent(eventId)}`
  const response =
    "launchNow" in action
      ? await api.post(`${path}/registration-launch`).json()
      : await api.put(`${path}/registration-schedule`, { json: action }).json()
  return organizerEventSchema.parse(response)
}
