import { z } from "zod"

/**
 * Filters of the applications list that the occupancy counts link to:
 * a term, a status (also the queue to evaluate) and, with gendered rooms, a gender. The payment filter lists each payment state.
 */
export const applicationsSearchSchema = z.object({
  view: z.enum(["CHANGE_REQUESTS"]).optional(),
  q: z.string().trim().max(100).optional().catch(undefined),
  term: z.string().optional(),
  status: z.enum(["TO_EVALUATE", "CONFIRMED", "WAITLISTED", "CANCELLED", "ARCHIVED"]).optional(),
  gender: z.enum(["FEMALE", "MALE"]).optional(),
  payment: z
    .enum(["DEBT", "NOTHING_DUE", "UNPAID", "PARTIALLY_PAID", "PAID", "OVERPAID"])
    .optional(),
  /** Waitlisted with a free bed in a manually evaluated term: the card "Náhradníci k vyřešení". */
  waitlist: z.enum(["FREE_BED"]).optional(),
  /** Applicants who asked to settle the accommodation individually. */
  accommodation: z.enum(["INDIVIDUAL"]).optional(),
  /** Applicants with a required document not handed in yet: the card "Chybějící dokumenty". */
  document: z.enum(["MISSING"]).optional(),
  /** Page of the list, 1-based; absent means the first. Not a filter: it isn't remembered per event. */
  page: z.coerce.number().int().min(1).max(10000).optional().catch(undefined),
})
export type ApplicationsSearch = z.infer<typeof applicationsSearchSchema>
