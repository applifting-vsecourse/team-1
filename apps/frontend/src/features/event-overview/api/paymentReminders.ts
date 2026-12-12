import { z } from "zod"

import { api } from "@/lib/api-client"

const reminderRowsSchema = z.object({
  rows: z.array(
    z.object({
      applicationId: z.string(),
      applicationTermId: z.string(),
      firstName: z.string(),
      lastName: z.string(),
      termNumber: z.number().int(),
      termName: z.string().nullable(),
      startsOn: z.string(),
      endsOn: z.string(),
      owedCzk: z.number().int(),
    }),
  ),
})

export type ReminderRow = z.infer<typeof reminderRowsSchema>["rows"][number]

/** Sends the one payment reminder of each chosen term; the server refuses a term that no longer waits. */
export async function sendPaymentReminders(
  eventId: string,
  applicationTermIds: string[],
): Promise<ReminderRow[]> {
  const json = await api
    .post(`organizer/events/${encodeURIComponent(eventId)}/payment-reminders`, {
      json: { applicationTermIds },
    })
    .json()
  return reminderRowsSchema.parse(json).rows
}

export async function setApplicationPaymentReminder(
  applicationId: string,
  isEnabled: boolean,
): Promise<void> {
  await api.put(`organizer/applications/${encodeURIComponent(applicationId)}/payments/reminder`, {
    json: { isEnabled },
  })
}
