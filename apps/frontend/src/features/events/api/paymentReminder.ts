import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"
import { eventKeys } from "@/lib/queryKeys"

const previewSchema = z.object({
  applications: z.number().int(),
  rows: z.array(
    z.object({
      applicationTermId: z.string(),
      firstName: z.string(),
      lastName: z.string(),
      termName: z.string().nullable(),
      startsOn: z.string(),
      endsOn: z.string(),
      owedCzk: z.number().int(),
    }),
  ),
})

export type AutomaticReminderPreview = z.infer<typeof previewSchema>

/** What switching the automatic reminder on would send at once; never cached, it changes by the minute. */
export const automaticReminderPreviewQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: [...eventKeys.detail(eventId), "automaticReminderPreview"],
    gcTime: 0,
    staleTime: 0,
    queryFn: async ({ signal }) =>
      previewSchema.parse(
        await api
          .get(
            `organizer/events/${encodeURIComponent(eventId)}/payment-reminders/automatic-preview`,
            { signal },
          )
          .json(),
      ),
  })

/** `PUT /api/organizer/events/:eventId/payment-reminders/automatic` — on also sends the overdue ones. */
export async function setAutomaticPaymentReminder(
  eventId: string,
  isEnabled: boolean,
): Promise<{ sent: number }> {
  return z.object({ sent: z.number().int() }).parse(
    await api
      .put(`organizer/events/${encodeURIComponent(eventId)}/payment-reminders/automatic`, {
        json: { isEnabled },
      })
      .json(),
  )
}
