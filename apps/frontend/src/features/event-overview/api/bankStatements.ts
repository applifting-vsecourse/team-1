import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { overviewKeys } from "@/features/event-overview/api/queryKeys"

const importResultSchema = z.object({
  source: z.enum(["fio", "saved", "mapped"]).optional(),
  matchedCount: z.number().int(),
  matchedCzk: z.number().int(),
  unmatchedTransactions: z.array(z.object({ id: z.string(), amountCents: z.number().int() })),
  unmatchedCount: z.number().int(),
  unmatchedCzk: z.number(),
  overpaidCount: z.number().int(),
  overpaidCzk: z.number().int(),
  duplicateCount: z.number().int(),
  ignoredCount: z.number().int(),
  /** The uploaded CSV with the result of each row, in the request language. */
  annotatedCsv: z.string(),
})
export type StatementImportResult = z.infer<typeof importResultSchema>

const previewSchema = z.object({
  needsMapping: z.literal(true),
  headers: z.array(z.string()),
  rows: z.array(z.array(z.string())),
})
export type StatementPreview = z.infer<typeof previewSchema>
export type StatementColumns = {
  date: number
  amount: number
  variableSymbol: number
  payer?: number
  message?: number
  paymentId?: number
}

export const UNMATCHED_REASONS = [
  "NO_VARIABLE_SYMBOL",
  "UNKNOWN_VARIABLE_SYMBOL",
  "UNSUPPORTED_CURRENCY",
  "AMOUNT_NOT_WHOLE",
] as const

const unmatchedSchema = z.object({
  transactions: z.array(
    z.object({
      id: z.string(),
      /** `YYYY-MM-DD` */
      bookedOn: z.string(),
      /** Hundredths of the currency. */
      amountCents: z.number().int(),
      currency: z.string(),
      variableSymbol: z.string().nullable(),
      counterpartyName: z.string().nullable(),
      message: z.string().nullable(),
      reason: z.enum(UNMATCHED_REASONS),
      previousReceiptId: z.string().nullish(),
      applicationId: z.string().nullable(),
      applicantName: z.string().nullable(),
    }),
  ),
})
export type OnAssigned = (transaction: UnmatchedTransaction, overpaidCzk: number) => void
export type UnmatchedTransaction = z.infer<typeof unmatchedSchema>["transactions"][number]

const path = (eventId: string) => `organizer/events/${encodeURIComponent(eventId)}`

export const unmatchedTransactionsQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: overviewKeys.unmatchedTransactions(eventId),
    queryFn: async ({ signal }) =>
      unmatchedSchema.parse(
        await api.get(`${path(eventId)}/bank-transactions/unmatched`, { signal }).json(),
      ),
  })

/** `POST /api/organizer/events/:eventId/bank-statements` — the CSV text itself is the body. */
export async function uploadBankStatement(
  eventId: string,
  file: File,
  columns?: StatementColumns,
): Promise<StatementImportResult | StatementPreview> {
  return z.union([previewSchema, importResultSchema]).parse(
    await api
      .post(`${path(eventId)}/bank-statements`, {
        searchParams: columns ? { columns: JSON.stringify(columns) } : undefined,
        body: file,
        headers: { "Content-Type": "text/csv" },
      })
      .json(),
  )
}

const candidatesSchema = z.object({
  /** The amount the backend computed `afterPayment` from. */
  previewAmountCents: z.number().int().nullable(),
  candidates: z.array(
    z.object({
      id: z.string(),
      number: z.number().int(),
      firstName: z.string(),
      lastName: z.string(),
      terms: z.array(
        z.object({
          termId: z.string(),
          termNumber: z.number().int(),
          name: z.string().nullable(),
          startsOn: z.string(),
          endsOn: z.string(),
          status: z.enum(["TO_EVALUATE", "CONFIRMED", "WAITLISTED", "CANCELLED", "ARCHIVED"]),
          /** Due minus paid; negative = an overpayment. */
          owedCzk: z.number().int(),
          paidCzk: z.number().int(),
          /** What the payment of the requested transaction does to the term, computed by the backend. */
          afterPayment: z
            .object({
              fromCzk: z.number().int(),
              toCzk: z.number().int(),
              restCzk: z.number().int(),
              overCzk: z.number().int(),
            })
            .nullable(),
        }),
      ),
    }),
  ),
})
export type ApplicationCandidate = z.infer<typeof candidatesSchema>["candidates"][number]
export type CandidateTerm = ApplicationCandidate["terms"][number]
export type AfterPayment = NonNullable<CandidateTerm["afterPayment"]>

/** `GET …/bank-transactions/application-candidates?q=` — at most ten applications of the event. */
export const applicationCandidatesQueryOptions = (
  eventId: string,
  query: string,
  { id: transactionId, amountCents }: UnmatchedTransaction,
) =>
  queryOptions({
    // The preview depends on the amount, which a re-import can change.
    queryKey: overviewKeys.applicationCandidates(eventId, transactionId, amountCents, query),
    queryFn: async ({ signal }) =>
      candidatesSchema.parse(
        await api
          .get(`${path(eventId)}/bank-transactions/application-candidates`, {
            signal,
            searchParams: { q: query, transactionId },
          })
          .json(),
      ),
  })

/** `POST …/bank-transactions/:id/match` — the payment of the transaction goes to one term. */
export async function matchTransaction(
  eventId: string,
  { id, amountCents, previousReceiptId }: UnmatchedTransaction,
  applicationId: string,
  termId: string,
): Promise<{ overpaidCzk: number }> {
  const response = await api.post(
    `${path(eventId)}/bank-transactions/${encodeURIComponent(id)}/match`,
    {
      json: {
        applicationId,
        termId,
        amountCents,
        ...(previousReceiptId ? { previousReceiptId } : {}),
      },
    },
  )
  return z.object({ overpaidCzk: z.number().int().nonnegative() }).parse(await response.json())
}
