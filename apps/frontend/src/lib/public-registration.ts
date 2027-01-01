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
