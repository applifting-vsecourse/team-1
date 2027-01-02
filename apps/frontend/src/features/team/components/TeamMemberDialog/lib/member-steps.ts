import type { FieldErrors } from "react-hook-form"

import type { MemberFormValues } from "@/features/team/components/TeamMemberDialog/lib/member-form"

export type MemberStep = 1 | 2
export const MEMBER_STEP_COUNT = 2

/** The fields of step 2; every other field is in step 1. */
export const STAY_FIELDS = [
  "termIds",
  "mealOptionIds",
  "allergies",
] as const satisfies readonly (keyof MemberFormValues)[]

/** The step to show so that the organizer sees what is wrong; the first one when both are. */
export function stepWithError(errors: FieldErrors<MemberFormValues>): MemberStep {
  const isStayField = (name: string) => STAY_FIELDS.some((field) => field === name)
  return Object.keys(errors).every(isStayField) ? 2 : 1
}
