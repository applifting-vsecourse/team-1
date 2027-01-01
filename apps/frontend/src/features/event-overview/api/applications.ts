import { keepPreviousData, queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

const applicationSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  birthDate: z.string(),
  gender: z.enum(["FEMALE", "MALE"]),
  individualAccommodation: z.boolean(),
  email: z.string(),
  phone: z.string().nullable(),
  variableSymbol: z.string(),
  submittedAt: z.string(),
  amountDueCzk: z.number().int(),
  amountPaidCzk: z.number().int(),
  /** Never negative; an overpayment is in `amountOverpaidCzk`. */
  amountOwedCzk: z.number().int(),
  amountOverpaidCzk: z.number().int(),
  paymentStatus: z.enum(["NOTHING_DUE", "UNPAID", "PARTIALLY_PAID", "PAID", "OVERPAID"]),
  terms: z.array(
    z.object({
      id: z.string(),
      name: z.string().nullable(),
      startsOn: z.string(),
      endsOn: z.string(),
      status: z.enum(["TO_EVALUATE", "CONFIRMED", "WAITLISTED", "CANCELLED", "ARCHIVED"]),
      priceCzk: z.number().int(),
      // Older list responses do not include the capacity preview.
      confirmationExceedsCapacity: z.boolean().optional(),
      waitlistPosition: z.number().int().nullable().default(null),
    }),
  ),
})
export type ListedApplication = z.infer<typeof applicationSchema>
export type ApplicationListFilters = Omit<ApplicationsSearch, "status"> & {
  status?: ApplicationsSearch["status"] | "PARTICIPATING"
}

export const applicationsQueryOptions = (eventId: string, filters: ApplicationListFilters) =>
  queryOptions({
    queryKey: overviewKeys.applications(eventId, filters),
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      const searchParams = new URLSearchParams()
      if (filters.q) searchParams.set("q", filters.q)
      if (filters.term) searchParams.set("termId", filters.term)
      if (filters.status) searchParams.set("status", filters.status)
      if (filters.gender) searchParams.set("gender", filters.gender)
      if (filters.payment) searchParams.set("payment", filters.payment)
      if (filters.waitlist) searchParams.set("waitlist", filters.waitlist)
      if (filters.accommodation) searchParams.set("accommodation", filters.accommodation)
      if (filters.document) searchParams.set("document", filters.document)
      return z.array(applicationSchema).parse(
        await api
          .get(`organizer/events/${encodeURIComponent(eventId)}/applications`, {
            searchParams,
            signal,
          })
          .json(),
      )
    },
  })
