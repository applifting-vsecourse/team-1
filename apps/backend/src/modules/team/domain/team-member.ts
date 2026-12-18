import type { Gender } from "@/shared/domain/gender"
import type { ErrorCode } from "@/shared/errors/error-code"

export type TeamMemberInput = {
  name: string
  /** Free text; the frontend only suggests the usual functions. */
  function: string
  email?: string | null
  phone?: string | null
  gender: Gender
  termIds: string[]
}

/** What is stored: trimmed, blank contact turned into `null`, each term once. */
export type TeamMemberData = {
  name: string
  function: string
  email: string | null
  phone: string | null
  gender: Gender
  termIds: string[]
}

export type TeamMemberDecision = { data: TeamMemberData } | { error: ErrorCode }

const blankToNull = (value: string | null | undefined): string | null => {
  const trimmed = value?.trim() ?? ""
  return trimmed === "" ? null : trimmed
}

/**
 * Whether a member may be saved the way the organizer filled the form. `activeTermIds` are the
 * event's terms that are not cancelled: a member can only join those (D-336 gives them a bed in
 * the term, and a cancelled term has none).
 */
export function decideTeamMember(
  input: TeamMemberInput,
  activeTermIds: ReadonlySet<string>,
): TeamMemberDecision {
  const name = input.name.trim()
  if (name === "") return { error: "TEAM_MEMBER_NAME_REQUIRED" }
  const memberFunction = input.function.trim()
  if (memberFunction === "") return { error: "TEAM_MEMBER_FUNCTION_REQUIRED" }
  const termIds = [...new Set(input.termIds)]
  if (termIds.length === 0) return { error: "TEAM_MEMBER_TERM_REQUIRED" }
  if (termIds.some((termId) => !activeTermIds.has(termId))) {
    return { error: "TEAM_MEMBER_TERM_NOT_IN_EVENT" }
  }
  return {
    data: {
      name,
      function: memberFunction,
      email: blankToNull(input.email),
      phone: blankToNull(input.phone),
      gender: input.gender,
      termIds,
    },
  }
}
