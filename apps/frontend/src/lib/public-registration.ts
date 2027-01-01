import { z } from "zod"

export const publicRegistrationSchema = z.object({
  scheduledRegistrationAt: z.string().nullable().optional(),
  registrationLaunchedAt: z.string().nullable().optional(),
  registrationScheduleChanged: z.boolean().optional(),
})

export type PublicRegistration = z.infer<typeof publicRegistrationSchema>

export function isAwaitingLaunch(event: PublicRegistration) {
  return (
    !event.registrationLaunchedAt &&
    Boolean(event.scheduledRegistrationAt ?? event.registrationScheduleChanged)
  )
}

// Refresh at the announced time, with fewer requests when launch is still far away.
export function launchRefreshInterval(event?: PublicRegistration, now = Date.now()) {
  if (!event?.scheduledRegistrationAt || event.registrationLaunchedAt) return false
  const remaining = Date.parse(event.scheduledRegistrationAt) - now
  return remaining > 0 ? Math.min(remaining, 60_000) : 5_000
}
