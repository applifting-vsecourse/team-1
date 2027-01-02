import { mealsWrite } from "@/modules/health-access/domain/health-access"
import type { Gender } from "@/shared/domain/gender"
import type { ErrorCode } from "@/shared/errors/error-code"
import type { TeamMember } from "./team"

export const TEAM_ALLERGIES_MAX_LENGTH = 1000

type MemberMeals = Pick<TeamMember, "mealOptionIds" | "allergies">

export const hasMemberMeals = (member: MemberMeals): boolean =>
  member.mealOptionIds.length > 0 || member.allergies !== null

export function memberMealsWrite(before: MemberMeals | null, after: MemberMeals) {
  const fields = (member: MemberMeals | null) => ({
    optionIds: member?.mealOptionIds ?? [],
    allergies: member?.allergies ?? null,
    specialRequest: null,
    noRestrictions: false,
  })
  return mealsWrite(fields(before), fields(after))
}

export function planMemberMealsUpdate(
  current: MemberMeals & { updatedAt: Date },
  input: Pick<TeamMemberInput, "mealOptionIds" | "allergies"> & { mealsVersion?: string | null },
  validated: MemberMeals,
): "keep" | "replace" | "conflict" {
  if (input.mealOptionIds === undefined && input.allergies === undefined) return "keep"
  // Older clients fill in blanks for fields omitted from the list. Don't silently discard a new entry either.
  if (input.mealsVersion === undefined) {
    return hasMemberMeals(validated) && memberMealsWrite(current, validated) ? "conflict" : "keep"
  }
  // A second organizer may have entered the first restriction since the list was read.
  if (input.mealsVersion === null) return hasMemberMeals(current) ? "conflict" : "replace"
  return current.updatedAt.toISOString() === input.mealsVersion ? "replace" : "conflict"
}

export type TeamMemberInput = {
  name: string
  /** Free text; the frontend only suggests the usual functions. */
  function: string
  email?: string | null
  phone?: string | null
  gender: Gender
  termIds: string[]
  /** Ticked meal restrictions of the event, as of an application; optional. */
  mealOptionIds?: string[]
  allergies?: string | null
}

/** What is stored: trimmed, blank optional values turned into `null`, each id once. */
export type TeamMemberData = {
  name: string
  function: string
  email: string | null
  phone: string | null
  gender: Gender
  termIds: string[]
  mealOptionIds: string[]
  allergies: string | null
}

export type TeamMemberDecision = { data: TeamMemberData } | { error: ErrorCode }

/** What the decision needs to know about the event the member joins. */
export type TeamMemberEvent = {
  /** The terms that are not cancelled: a cancelled term has no beds to take. */
  activeTermIds: ReadonlySet<string>
  mealOptionIds: ReadonlySet<string>
}

const blankToNull = (value: string | null | undefined): string | null => {
  const trimmed = value?.trim() ?? ""
  return trimmed === "" ? null : trimmed
}

/**
 * Whether a member may be saved the way the organizer filled the form (D-372: the gender and at
 * least one contact are required, the meal restriction is optional). The first problem wins, in
 * the order the form shows the fields.
 */
export function decideTeamMember(
  input: TeamMemberInput,
  event: TeamMemberEvent,
): TeamMemberDecision {
  const name = input.name.trim()
  if (name === "") return { error: "TEAM_MEMBER_NAME_REQUIRED" }
  const memberFunction = input.function.trim()
  if (memberFunction === "") return { error: "TEAM_MEMBER_FUNCTION_REQUIRED" }
  const email = blankToNull(input.email)
  const phone = blankToNull(input.phone)
  if (email === null && phone === null) return { error: "TEAM_MEMBER_CONTACT_REQUIRED" }
  const termIds = [...new Set(input.termIds)]
  if (termIds.length === 0) return { error: "TEAM_MEMBER_TERM_REQUIRED" }
  if (termIds.some((termId) => !event.activeTermIds.has(termId))) {
    return { error: "TEAM_MEMBER_TERM_NOT_IN_EVENT" }
  }
  const mealOptionIds = [...new Set(input.mealOptionIds ?? [])]
  if (mealOptionIds.some((id) => !event.mealOptionIds.has(id))) {
    return { error: "TEAM_MEMBER_MEAL_OPTION_INVALID" }
  }
  return {
    data: {
      name,
      function: memberFunction,
      email,
      phone,
      gender: input.gender,
      termIds,
      mealOptionIds,
      allergies: blankToNull(input.allergies),
    },
  }
}
