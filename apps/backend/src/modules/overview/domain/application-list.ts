import { computeAvailablePlaces, RoomCapacity } from "@/modules/applications/domain/capacity"
import {
  ApplicationTermStatus,
  COUNTED_PARTICIPATION_STATUSES,
} from "@/modules/applications/domain/evaluation"
import { EvaluationMode } from "@/modules/applications/domain/evaluation-mode"
import {
  computeApplicationDue,
  computeApplicationPaid,
} from "@/modules/applications/domain/payment-details"
import {
  computeApplicationOverpaid,
  computeApplicationOwed,
  computeApplicationPayable,
  computeApplicationPaymentStatus,
  PaymentStatus,
} from "@/modules/applications/domain/pricing"
import { exceedsCapacityWhenConfirmed } from "@/modules/applications/domain/status-transition"
import { eligibleSubstitutes } from "@/modules/applications/domain/substitutes"
import { variableSymbol } from "@/modules/applications/domain/variable-symbol"
import {
  bedGroup,
  RoomMode,
  waitlistKey,
  waitlistPositions,
} from "@/modules/applications/domain/waitlist"
import { Gender } from "@/shared/domain/gender"

export type ApplicationFilters = {
  q?: string
  termId?: string
  status?: ApplicationTermStatus | "PARTICIPATING"
  gender?: Gender
  payment?: FilterablePaymentStatus
  /** `FREE_BED`: waitlisted in a term with a free bed for them (US-51, US-104, US-31). */
  waitlist?: WaitlistFilter
  /** `INDIVIDUAL`: the applicant asked to settle the accommodation individually (US-38). */
  accommodation?: AccommodationFilter
  /** `MISSING`: at least one required document is not handed in yet (D-394). */
  document?: DocumentFilter
}
export const DOCUMENT_FILTERS = ["MISSING"] as const
export type DocumentFilter = (typeof DOCUMENT_FILTERS)[number]
export const ACCOMMODATION_FILTERS = ["INDIVIDUAL"] as const
export type AccommodationFilter = (typeof ACCOMMODATION_FILTERS)[number]
export const WAITLIST_FILTERS = ["FREE_BED"] as const
export type WaitlistFilter = (typeof WAITLIST_FILTERS)[number]
/**
 * Every payment status can be filtered on, "nothing due" (a waitlisted application) too.
 * `DEBT` is an application with a confirmed term that is not fully paid, the participants of
 * the payments overview (US-45) and of the attention card (US-51). An overpayment of another term
 * does not hide it (D-088).
 */
export type FilterablePaymentStatus = PaymentStatus | "DEBT"
export const FILTERABLE_PAYMENT_STATUSES: FilterablePaymentStatus[] = [
  "DEBT",
  "NOTHING_DUE",
  "UNPAID",
  "PARTIALLY_PAID",
  "PAID",
  "OVERPAID",
]
export type ListedApplication = {
  number: number
  id: string
  firstName: string
  lastName: string
  birthDate: Date
  gender: Gender
  individualAccommodation: boolean
  email: string
  phone: string | null
  submittedAt: Date
  /**
   * Required documents of the event not handed in yet; 0 for an applicant who takes part in no
   * term and when the event has the module off.
   */
  missingDocumentCount: number
  /** How the event evaluates applications (US-101). */
  evaluationMode: EvaluationMode
  terms: {
    id: string
    name: string | null
    startsOn: Date
    endsOn: Date
    /** Room mode of the term decides its waitlist queues (US-99, D-063). */
    roomMode: RoomMode
    /** Rooms of the term, from which its free beds are computed. */
    rooms: RoomCapacity[]
    status: ApplicationTermStatus
    priceCzk: number
    /** `Term.number`. */
    termNumber: number
    /** Non-cancelled payment rows of this application in this term. */
    payments: { amountCzk: number }[]
    /** The amount the organizer kept of the term; absent or 0 without one. */
    retainedCzk?: number
  }[]
}

export type ApplicationListEntry = Omit<
  ListedApplication,
  "number" | "terms" | "evaluationMode" | "missingDocumentCount"
> & {
  terms: (Omit<
    ListedApplication["terms"][number],
    "payments" | "termNumber" | "rooms" | "retainedCzk"
  > & {
    /** 1-based place in the waitlist of the term and bed group; null unless waitlisted (US-30). */
    waitlistPosition: number | null
    confirmationExceedsCapacity: boolean
  })[]
  variableSymbol: string
  amountDueCzk: number
  amountPaidCzk: number
  amountOwedCzk: number
  amountOverpaidCzk: number
  paymentStatus: PaymentStatus
}

/** The summary variable symbol and the symbol of every term, so any of them finds the application. */
const searchableSymbols = (row: ListedApplication): string =>
  [
    variableSymbol(row.number),
    ...row.terms.map((term) => variableSymbol(row.number, term.termNumber)),
  ].join(" ")

/**
 * Applications waitlisted in a term that has a free bed for them: the ones the
 * organizer can approve now. The single predicate of the list filter and of the card "Náhradníci
 * k vyřešení" (US-51). Free beds come from `eligibleSubstitutes`, the same as for US-104.
 */
export function approvableSubstituteIds(rows: ListedApplication[]): Set<string> {
  const ids = new Set<string>()
  const termIds = new Set(rows.flatMap((row) => row.terms.map((term) => term.id)))
  for (const termId of termIds) {
    const members = rows.flatMap((row) =>
      row.terms.filter((term) => term.id === termId).map((term) => ({ row, term })),
    )
    const rooms = members[0]!.term.rooms
    // Both evaluation modes (US-31): the automatic one fills only the beds an action freed, a bed
    // that a bigger capacity made is left to the organizer.
    const candidates = members.map(({ row, term }) => ({
      applicationId: row.id,
      termId,
      roomMode: term.roomMode,
      gender: row.gender,
      status: term.status,
      submittedAt: row.submittedAt,
      number: row.number,
    }))
    const confirmedGenders = members
      .filter(({ term }) => term.status === "CONFIRMED")
      .map(({ row }) => row.gender)
    for (const { applicationId } of eligibleSubstitutes({ rooms, confirmedGenders }, candidates))
      ids.add(applicationId)
  }
  return ids
}

export function applicationList(
  rows: ListedApplication[],
  filters: ApplicationFilters,
): ApplicationListEntry[] {
  const capacityInputs = new Map<string, { rooms: RoomCapacity[]; confirmedGenders: Gender[] }>()
  for (const row of rows) {
    for (const term of row.terms) {
      const inputs = capacityInputs.get(term.id) ?? { rooms: term.rooms, confirmedGenders: [] }
      if (term.status === "CONFIRMED") inputs.confirmedGenders.push(row.gender)
      capacityInputs.set(term.id, inputs)
    }
  }
  const freePlaces = new Map(
    Array.from(capacityInputs, ([id, { rooms, confirmedGenders }]) => [
      id,
      computeAvailablePlaces(rooms, confirmedGenders),
    ]),
  )

  // The place in the waitlist is counted before filtering, so a filter never renumbers the queue.
  const positions = waitlistPositions(
    rows.flatMap((row) =>
      row.terms.map((term) => ({
        applicationId: row.id,
        termId: term.id,
        roomMode: term.roomMode,
        gender: row.gender,
        status: term.status,
        submittedAt: row.submittedAt,
        number: row.number,
      })),
    ),
  )
  const positionOf = (row: ListedApplication, termId: string): number | null =>
    positions.get(waitlistKey(row.id, termId)) ?? null
  const isWaitlistView = filters.status === "WAITLISTED" && filters.termId !== undefined
  const normalize = (value: string): string =>
    value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  const words = normalize(filters.q ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  // The queue of applications to evaluate goes from the oldest, so they are decided fairly (US-103).
  const isQueue = filters.status === "TO_EVALUATE"
  const ordered = isQueue
    ? [...rows].sort(
        (a, b) => a.submittedAt.getTime() - b.submittedAt.getTime() || a.number - b.number,
      )
    : rows
  const approvable = filters.waitlist === "FREE_BED" ? approvableSubstituteIds(rows) : null
  const entries = ordered
    .filter(
      (row) =>
        (!approvable || approvable.has(row.id)) &&
        words.every((word) =>
          normalize(
            `${row.firstName} ${row.lastName} ${row.email} ${searchableSymbols(row)}`,
          ).includes(word),
        ) &&
        (!filters.gender || row.gender === filters.gender) &&
        (filters.accommodation !== "INDIVIDUAL" || row.individualAccommodation) &&
        (filters.document !== "MISSING" || row.missingDocumentCount > 0) &&
        (filters.payment !== "DEBT" || computeApplicationPayable(row.terms) > 0) &&
        (!(filters.termId || filters.status) ||
          row.terms.some(
            (term) =>
              (!filters.termId || term.id === filters.termId) &&
              (!filters.status ||
                (filters.status === "PARTICIPATING"
                  ? COUNTED_PARTICIPATION_STATUSES.includes(term.status)
                  : term.status === filters.status)),
          )),
    )
    .map((row) => {
      const amountDueCzk = computeApplicationDue(row.terms)
      const amountPaidCzk = computeApplicationPaid(row.terms)
      return {
        id: row.id,
        firstName: row.firstName,
        lastName: row.lastName,
        birthDate: row.birthDate,
        gender: row.gender,
        individualAccommodation: row.individualAccommodation,
        email: row.email,
        phone: row.phone,
        variableSymbol: variableSymbol(row.number),
        submittedAt: row.submittedAt,
        terms: row.terms.map((term) => ({
          id: term.id,
          name: term.name,
          startsOn: term.startsOn,
          endsOn: term.endsOn,
          roomMode: term.roomMode,
          status: term.status,
          priceCzk: term.priceCzk,
          waitlistPosition: positionOf(row, term.id),
          confirmationExceedsCapacity: exceedsCapacityWhenConfirmed(
            row.gender,
            freePlaces.get(term.id)!,
          ),
        })),
        amountDueCzk,
        amountPaidCzk,
        amountOwedCzk: computeApplicationOwed(row.terms),
        amountOverpaidCzk: computeApplicationOverpaid(row.terms),
        paymentStatus: computeApplicationPaymentStatus(row.terms),
      }
    })
    .filter(
      (row) =>
        filters.payment === undefined ||
        filters.payment === "DEBT" ||
        row.paymentStatus === filters.payment,
    )
  if (!isWaitlistView) return entries
  // One term's waitlist: each bed group in the order of receipt (US-30).
  const termOf = (entry: ApplicationListEntry) =>
    entry.terms.find((term) => term.id === filters.termId)
  const place = (entry: ApplicationListEntry): number => termOf(entry)?.waitlistPosition ?? 0
  const group = (entry: ApplicationListEntry): string =>
    bedGroup(termOf(entry)?.roomMode ?? "GENDERED", entry.gender)
  return entries.sort((a, b) => group(a).localeCompare(group(b)) || place(a) - place(b))
}
