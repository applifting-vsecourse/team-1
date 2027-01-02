/** What was done with the data (D-326). The record never holds the data themselves. */
export type HealthAccessKind = "VIEWED" | "PRINTED" | "EXPORTED" | "ENTERED" | "CHANGED"

/** Which data: the health restriction, the meal restrictions of one application, the kitchen summary of a term, or an uploaded document. */
export type HealthAccessSubject = "HEALTH" | "MEALS" | "KITCHEN_SUMMARY" | "DOCUMENT"

export const HEALTH_ACCESS_PAGE_SIZE = 20

/** A printed or exported summary is one action; the client reports it, the server decides whom it concerns. */
export type SummaryAction = "PRINT" | "EXPORT"

export const summaryActionKind = (action: SummaryAction): "PRINTED" | "EXPORTED" =>
  action === "PRINT" ? "PRINTED" : "EXPORTED"

/** Whose data it is: an application, or a member of the organizing team (never both). */
export type HealthAccessOwner = { applicationId: string } | { teamMemberId: string }

/** What a record is written for; a member's name is kept because the records outlive the member (D-405). */
export type HealthAccessTarget =
  { applicationId: string } | { teamMemberId: string; teamMemberName: string }

export type HealthAccessEntry = HealthAccessTarget & {
  organizationId: string
  actor: { id: string; name: string }
  kind: HealthAccessKind
  subject: HealthAccessSubject
  /** The term of a kitchen summary; `null` for the other subjects. */
  termId: string | null
}

type MealFields = {
  optionIds: string[]
  allergies: string | null
  specialRequest: string | null
  noRestrictions: boolean
}

/** There is something to look at: a ticked option, allergies or a request ("no restriction" shows nothing). */
export const hasMealRestriction = (
  meals: Pick<MealFields, "optionIds" | "allergies" | "specialRequest">,
): boolean =>
  meals.optionIds.length > 0 || meals.allergies !== null || meals.specialRequest !== null

/**
 * What a save of the meal restrictions was: the first answer is "entered", a later different one "changed",
 * a save that changes nothing is not an event.
 */
export function mealsWrite(before: MealFields, after: MealFields): "ENTERED" | "CHANGED" | null {
  const options = (meals: MealFields) => [...meals.optionIds].sort().join(",")
  const same =
    options(before) === options(after) &&
    before.allergies === after.allergies &&
    before.specialRequest === after.specialRequest &&
    before.noRestrictions === after.noRestrictions
  if (same) return null
  const answered = before.noRestrictions || hasMealRestriction(before)
  return answered ? "CHANGED" : "ENTERED"
}
