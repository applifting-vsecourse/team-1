import type { TeamMember, TeamTerm } from "@/features/team/api/team"

/** The member's terms and, for each, the room the member sleeps in; one row per term so the two columns line up. */
export function termRows(member: TeamMember, terms: TeamTerm[]) {
  return terms.flatMap((term) => {
    const memberTerm = member.terms.find(({ termId }) => termId === term.id)
    return memberTerm ? [{ term, roomName: memberTerm.roomName }] : []
  })
}
