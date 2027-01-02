import { keepPreviousData, queryOptions, type QueryFunctionContext } from "@tanstack/react-query"
import { z } from "zod"

import { api, apiErrorCode } from "@/lib/api-client"

import { overviewKeys } from "@/features/event-overview/api/queryKeys"

export const paymentApplicationSchema = z.object({
  id: z.string(),
  eventId: z.string(),
  eventName: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  individualAccommodation: z.boolean(),
  accommodationRequest: z.string().nullable(),
  code: z.string(),
  /** Participant date of birth, `YYYY-MM-DD`. */
  birthDate: z.string(),
  gender: z.enum(["FEMALE", "MALE"]),
  pronouns: z.string().nullable(),
  /** Contact of the applicant who submitted the application. */
  email: z.string(),
  /** Phone of the participant; null for an application from before it was required. */
  phone: z.string().nullable(),
  /** The details can still be edited (D-141): the application has a live term that has not ended. */
  isEditable: z.boolean(),
  /** The payment reminder is switched off for the whole application since this time. */
  paymentReminderDisabledAt: z.string().nullable(),
  paymentReminderDisabledByName: z.string().nullable(),
  /** Account the organization receives payments to. */
  bankAccount: z.string(),
  amountDueCzk: z.number().int(),
  amountPaidCzk: z.number().int(),
  amountOwedCzk: z.number().int(),
  /** What a summary payment settles now; an overpaid term is not set off against another one. */
  payableCzk: z.number().int(),
  /** The term a refund is offered for first; null = no term has an overpayment (refund disabled). */
  refundableTermId: z.string().nullable(),
  terms: z.array(
    z.object({
      termId: z.string(),
      termNumber: z.number().int(),
      /** Optional name of the term; null = known by its dates only. */
      name: z.string().nullable(),
      /** Application number × 1000 + term number: pays this term only. */
      variableSymbol: z.string(),
      status: z.enum(["TO_EVALUATE", "CONFIRMED", "WAITLISTED", "CANCELLED", "ARCHIVED"]),
      priceCzk: z.number().int(),
      startsOn: z.string(),
      endsOn: z.string(),
      /** The frozen price while the term is confirmed, otherwise 0. */
      dueCzk: z.number().int(),
      paidCzk: z.number().int(),
      /** Due minus paid; negative = an overpayment of this term. */
      owedCzk: z.number().int(),
      /** Limit of a refund for this term, from the backend. */
      refundableCzk: z.number().int(),
      /** Kept of a cancelled term's overpayment (D-266); it is income, not a payment to give back. */
      retainedCzk: z.number().int(),
      /** `YYYY-MM-DD` of that income; null without one. */
      retainedOn: z.string().nullable(),
      paymentStatus: z.enum(["NOTHING_DUE", "UNPAID", "PARTIALLY_PAID", "PAID", "OVERPAID"]),
      paymentDueAt: z.string().datetime().nullable(),
      paymentReminderSentAt: z.string().nullable(),
      paymentReminderDeliveredAt: z.string().nullable(),
      /** Null with a sent time means the scheduler sent it. */
      paymentReminderSentByName: z.string().nullable(),
    }),
  ),
  /** Receipts, oldest first: money that arrived at once, split into rows per term. */
  payments: z.array(
    z.object({
      id: z.string(),
      amountCzk: z.number().int(),
      recordedByName: z.string(),
      createdAt: z.string(),
      cancelledAt: z.string().nullable(),
      correctsReceiptId: z.string().nullable(),
      isSummary: z.boolean().nullable(),
      rows: z.array(z.object({ termId: z.string(), amountCzk: z.number().int() })),
    }),
  ),
})
export type PaymentApplication = z.infer<typeof paymentApplicationSchema>
export type Payment = PaymentApplication["payments"][number]
export type PaymentTerm = PaymentApplication["terms"][number]

const path = (id: string) => `organizer/applications/${encodeURIComponent(id)}/payments`

const correctionPreviewSchema = z.object({
  amountOwedCzk: z.number().int(),
  terms: z.array(
    z.object({
      termId: z.string(),
      owedCzk: z.number().int(),
      changeCzk: z.number().int(),
      allocatedCzk: z.number().int().optional(),
      newPaymentDueAt: z.string().datetime().nullish(),
    }),
  ),
})

export type CorrectionPreview = z.infer<typeof correctionPreviewSchema>

export const correctionPreviewQueryOptions = (
  applicationId: string,
  receiptId: string,
  amountCzk: number,
  termId?: string,
) =>
  queryOptions({
    queryKey: overviewKeys.correctionPreview(applicationId, receiptId, amountCzk, termId),
    retry: false,
    // Money is confirmed against it, so a cached answer is never good enough.
    staleTime: 0,
    gcTime: 0,
    queryFn: async ({ signal }) =>
      correctionPreviewSchema.parse(
        await api
          .post(`${path(applicationId)}/${encodeURIComponent(receiptId)}/preview`, {
            signal,
            json: { amountCzk, ...(termId === undefined ? {} : { termId }) },
          })
          .json(),
      ),
  })

async function readApplication({ client, queryKey }: QueryFunctionContext, id: string) {
  try {
    return paymentApplicationSchema.parse(await api.get(path(id)).json())
  } catch (error) {
    // A refused read takes the cached application with it: a later failure must not show it.
    // Removing the query here would make its screen ask again at once.
    if (apiErrorCode(error) === "FORBIDDEN") {
      client
        .getQueryCache()
        .find({ queryKey, exact: true })
        ?.setState({ data: undefined, status: "pending" })
    }
    throw error
  }
}

export const paymentQueryOptions = (id: string) =>
  queryOptions({
    queryKey: overviewKeys.paymentsOf(id),
    queryFn: (context) => readApplication(context, id),
  })

/**
 * The same read for a page that only needs to know whose application it is. Cached apart from the
 * detail's copy, which a refusal there can then remove while this one is on screen.
 */
export const applicationOwnerQueryOptions = (id: string) =>
  queryOptions({
    queryKey: overviewKeys.applicationOwner(id),
    queryFn: (context) => readApplication(context, id),
    gcTime: 0,
  })

const paymentPreviewSchema = z.object({
  paidCzk: z.number().int(),
  debtCzk: z.number().int(),
  overpaymentCzk: z.number().int(),
  isOverpaymentIncrease: z.boolean(),
})

export type PaymentPreview = z.infer<typeof paymentPreviewSchema>

/** The previous result keeps the preview in place while typing; its amounts must not be shown. */
export const paymentPreviewQueryOptions = (
  applicationId: string,
  amountCzk: number | undefined,
  termId?: string,
) =>
  queryOptions({
    queryKey: overviewKeys.paymentPreview(applicationId, amountCzk, termId),
    placeholderData: keepPreviousData,
    retry: false,
    queryFn: async ({ signal }) =>
      paymentPreviewSchema.parse(
        await api
          .get(`${path(applicationId)}/preview`, {
            signal,
            searchParams: { amountCzk: amountCzk ?? 0, ...(termId ? { termId } : {}) },
          })
          .json(),
      ),
  })

const paymentBankCandidatesSchema = z.object({
  transactions: z.array(
    z.object({
      id: z.string(),
      bookedOn: z.iso.date(),
      amountCents: z.number().int(),
      variableSymbol: z.string(),
      counterpartyName: z.string().nullable(),
      message: z.string().nullable(),
      differenceCents: z.number().int(),
      isSummary: z.boolean(),
    }),
  ),
})

export type PaymentBankCandidate = z.infer<
  typeof paymentBankCandidatesSchema
>["transactions"][number]

export const paymentBankCandidatesQueryOptions = (
  applicationId: string,
  amountCzk: number | undefined,
  termId?: string,
) =>
  queryOptions({
    queryKey: overviewKeys.paymentBankCandidates(applicationId, amountCzk, termId),
    enabled: amountCzk !== undefined,
    retry: false,
    queryFn: async ({ signal }) =>
      paymentBankCandidatesSchema.parse(
        await api
          .get(`${path(applicationId)}/bank-candidates`, {
            signal,
            searchParams: { amountCzk: amountCzk ?? 0, ...(termId ? { termId } : {}) },
          })
          .json(),
      ),
  })

/** With `termId` the payment is for that term only; without it, a summary payment split over the terms. */
export async function recordPayment(
  id: string,
  requestId: string,
  amountCzk: number | undefined,
  termId?: string,
  bankTransactionId?: string,
) {
  await api.post(path(id), {
    json: {
      requestId,
      ...(amountCzk === undefined ? {} : { amountCzk }),
      ...(termId === undefined ? {} : { termId }),
      ...(bankTransactionId === undefined ? {} : { bankTransactionId }),
    },
  })
}

export async function cancelPayment(id: string, payment: Payment) {
  await api.delete(`${path(id)}/${encodeURIComponent(payment.id)}`)
}

export async function correctPayment(
  id: string,
  payment: Payment,
  requestId: string,
  amountCzk: number,
  termId: string | undefined,
  preview: CorrectionPreview,
) {
  const expectedDueDates = preview.terms.flatMap(({ termId, newPaymentDueAt }) =>
    newPaymentDueAt ? [{ termId, dueAt: newPaymentDueAt }] : [],
  )
  await api.patch(`${path(id)}/${encodeURIComponent(payment.id)}`, {
    json: { requestId, amountCzk, expectedDueDates, ...(termId === undefined ? {} : { termId }) },
  })
}

const refundPreviewSchema = z.object({
  overpaymentCzk: z.number().int(),
  retainedCzk: z.number().int(),
  fromRetainedCzk: z.number().int(),
  overpaymentAfterCzk: z.number().int(),
  retainedAfterCzk: z.number().int(),
})
export type RefundPreview = z.infer<typeof refundPreviewSchema>

/** How the server splits a refund between the overpayment and the kept amount (D-392). */
export const refundPreviewQueryOptions = (
  applicationId: string,
  amountCzk: number,
  termId: string,
) =>
  queryOptions({
    queryKey: overviewKeys.refundPreview(applicationId, amountCzk, termId),
    retry: false,
    // Money is confirmed against it, so a cached answer is never good enough.
    staleTime: 0,
    gcTime: 0,
    queryFn: async ({ signal }) =>
      refundPreviewSchema.parse(
        await api
          .get(`${path(applicationId)}/refund-preview`, {
            signal,
            searchParams: { amountCzk, termId },
          })
          .json(),
      ),
  })

/** A refund is always taken from one term, so `termId` is required. */
export async function recordRefund(
  id: string,
  requestId: string,
  amountCzk: number,
  termId: string,
  /**
   * Lets the refund continue into the kept amount once the overpayment is used up. Carries the
   * balances of the confirmed preview; the server refuses the write when they changed.
   */
  confirmed?: { overpaymentCzk: number; retainedCzk: number },
) {
  await api.post(`${path(id)}/refunds`, {
    json: {
      requestId,
      amountCzk,
      termId,
      ...(confirmed && {
        fromRetained: true,
        expectedOverpaymentCzk: confirmed.overpaymentCzk,
        expectedRetainedCzk: confirmed.retainedCzk,
      }),
    },
  })
}

const cancellationFeePath = (applicationId: string, termId: string) =>
  `organizer/applications/${encodeURIComponent(applicationId)}/terms/${encodeURIComponent(termId)}/cancellation-fee`

/** Writes or changes the amount a cancelled term keeps (D-266); `date` is `YYYY-MM-DD`. */
export async function writeCancellationFee(
  applicationId: string,
  termId: string,
  input: { amountCzk: number; date: string },
) {
  await api.put(cancellationFeePath(applicationId, termId), { json: input })
}

export async function deleteCancellationFee(applicationId: string, termId: string) {
  await api.delete(cancellationFeePath(applicationId, termId))
}

export type EditApplicationInput = {
  pronouns?: string | null
  firstName: string
  lastName: string
  /** `YYYY-MM-DD`. */
  birthDate: string
  /** Optional; null = no phone. */
  phone: string | null
  individualAccommodation: boolean
  accommodationRequest: string | null
}

/** An organizer edits the participant's details; the server writes the history and tells the others. */
export async function saveApplicationDetails(id: string, input: EditApplicationInput) {
  await api.put(`organizer/applications/${encodeURIComponent(id)}/details`, { json: input })
}
