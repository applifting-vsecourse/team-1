import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { overviewKeys } from "@/features/event-overview/api/queryKeys"

const emailDeliveryIssueSchema = z.object({
  id: z.string(),
  applicationId: z.string(),
  recipient: z.string(),
  recipientName: z.string().nullable(),
  status: z.enum(["FAILED", "RETURNED", "UNCERTAIN"]),
  template: z.enum([
    "APPLICATION_CHANGE",
    "TERM_CANCELLED",
    "PAYMENT_RECEIVED",
    "SUBMISSION_CONFIRMATION",
    "CHANGE_REQUEST_STATUS",
    "PAYMENT_CORRECTION",
  ]),
  applicationChangeKind: z.string().nullable(),
  lastAttemptAt: z.iso.datetime(),
})

export type EmailDeliveryIssue = z.infer<typeof emailDeliveryIssueSchema>

export const emailDeliveryIssuesQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: overviewKeys.emailDeliveryIssues(eventId),
    queryFn: async ({ signal }) =>
      z
        .array(emailDeliveryIssueSchema)
        .parse(
          await api
            .get(
              `organizer/events/${encodeURIComponent(eventId)}/attention/email-delivery-issues`,
              { signal },
            )
            .json(),
        ),
  })
