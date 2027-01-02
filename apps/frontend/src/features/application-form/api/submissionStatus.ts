import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { applicationFormKeys } from "@/features/application-form/api/queryKeys"

const termSchema = z.object({
  termId: z.string(),
  name: z.string().nullable(),
  /** ISO date, `2027-07-04`. */
  startsOn: z.string(),
  endsOn: z.string(),
  /** `WAITLISTED` is shown as waitlisted — never as a place in line. */
  status: z.enum(["TO_EVALUATE", "CONFIRMED", "WAITLISTED", "CANCELLED", "ARCHIVED"]),
  priceCzk: z.number().int(),
})

const submittedApplicationSchema = z.object({
  /** Id of the application, for the link to its detail. */
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  /** Reference for people, `LKL-0048`. */
  code: z.string(),
  /** The summary variable symbol of the application (number × 1000), `48000`. */
  variableSymbol: z.string(),
  terms: z.array(termSchema),
  /** `NOTHING_DUE` while no term is confirmed. */
  paymentStatus: z.enum(["NOTHING_DUE", "UNPAID", "PARTIALLY_PAID", "PAID", "OVERPAID"]),
  /** What to pay and where; `null` when every term of this application is waitlisted. */
  payment: z
    .object({
      bankAccount: z.string(),
      summary: z.object({
        /** `…000`: pays everything of this application that is due now. */
        variableSymbol: z.string(),
        /** Still to pay, whole CZK. */
        payableCzk: z.number().int(),
      }),
      /** Confirmed terms; each debt falls due on its own date (D-363). */
      terms: z.array(
        z.object({
          owedCzk: z.number().int(),
          /** ISO instant; `null` when nothing is owed. */
          paymentDeadline: z.string().nullable(),
        }),
      ),
    })
    .nullable(),
})

export const submissionStatusSchema = z.object({
  eventName: z.string(),
  email: z.string(),
  /** The account was created by this submission (no password yet). */
  isNewAccount: z.boolean(),
  /** One per participant, in form order. */
  applications: z.array(submittedApplicationSchema),
})
export type SubmissionStatus = z.infer<typeof submissionStatusSchema>
export type SubmittedApplication = SubmissionStatus["applications"][number]

/** `GET /api/public/applications/:accessToken` — the page after sending. */
export const submissionStatusQueryOptions = (accessToken: string) =>
  queryOptions({
    queryKey: applicationFormKeys.submissionStatus(accessToken),
    queryFn: async (): Promise<SubmissionStatus> =>
      submissionStatusSchema.parse(
        await api
          // The application is already saved. Retry only loading its confirmation on a temporary failure.
          .get(`public/applications/${encodeURIComponent(accessToken)}`, {
            retry: { limit: 2, statusCodes: [500, 502, 503, 504], retryOnTimeout: true },
          })
          .json(),
      ),
  })

export type TermStatus = SubmittedApplication["terms"][number]["status"]
