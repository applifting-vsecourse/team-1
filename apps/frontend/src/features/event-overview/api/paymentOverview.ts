import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { overviewKeys } from "@/features/event-overview/api/queryKeys"

import { readPaymentData } from "./readPaymentData"
import { reminderRefetchInterval } from "./reminderDelivery"

const debtByReminderSchema = z.object({
  ALL: z.number().int(),
  SENT: z.number().int(),
  NOT_SENT: z.number().int(),
})
const paymentOverviewSchema = z.object({
  nextReminderAttemptInMs: z.number().int().nonnegative().nullable(),
  debtByFilter: z.object({
    ALL: debtByReminderSchema,
    UNPAID: debtByReminderSchema,
    PARTIALLY_PAID: debtByReminderSchema,
    OVERDUE: debtByReminderSchema,
    PAID: debtByReminderSchema,
  }),
  remindedDebtorCount: z.number().int(),
  totalDebtCzk: z.number().int(),
  debtorCount: z.number().int(),
  overdueCount: z.number().int(),
  lastStatementUploadedAt: z.string().nullable(),
  entries: z.array(
    z.object({
      applicationTermId: z.string(),
      applicationId: z.string(),
      applicationNumber: z.number().int().optional(),
      variableSymbol: z.string(),
      summaryVariableSymbol: z.string(),
      payableCzk: z.number().int().nonnegative(),
      firstName: z.string(),
      lastName: z.string(),
      email: z.string(),
      phone: z.string().nullable(),
      termId: z.string(),
      termName: z.string().nullable(),
      startsOn: z.string(),
      endsOn: z.string(),
      paymentStatus: z.enum(["NOTHING_DUE", "UNPAID", "PARTIALLY_PAID", "PAID", "OVERPAID"]),
      amountDueCzk: z.number().int(),
      amountPaidCzk: z.number().int(),
      amountOwedCzk: z.number().int(),
      paymentDueAt: z.string(),
      overdue: z.boolean(),
      reminderCount: z.number().int(),
      lastReminderAt: z.string().nullable(),
      lastReminderDeliveredAt: z.string().nullable(),
      reminderPending: z.boolean(),
      reminderDisabled: z.boolean(),
    }),
  ),
})

export type PaymentOverview = z.infer<typeof paymentOverviewSchema>
export type PaymentOverviewEntry = PaymentOverview["entries"][number]

export const paymentOverviewQueryOptions = (eventId: string) =>
  queryOptions<PaymentOverview>({
    queryKey: overviewKeys.paymentsOf(eventId),
    refetchInterval: reminderRefetchInterval,
    queryFn: (context) =>
      readPaymentData(context, async () =>
        paymentOverviewSchema.parse(
          await api
            .get(`organizer/events/${encodeURIComponent(eventId)}/payments`, {
              signal: context.signal,
            })
            .json(),
        ),
      ),
  })
