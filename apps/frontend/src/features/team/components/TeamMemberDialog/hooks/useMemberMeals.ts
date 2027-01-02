import { useId } from "react"
import { useQuery } from "@tanstack/react-query"

import {
  teamMemberMealsQueryOptions,
  type TeamMember,
  type TeamMemberMeals,
} from "@/features/team/api/team"

/**
 * Reads the meal restrictions of an edited member, which the server records as viewed. The opening of the dialog is
 * one viewing: the read has its own key and is never refetched, so saving the form does not record a second one.
 */
export function useMemberMeals(eventId: string, member: TeamMember | null, isEnabled: boolean) {
  const openingId = useId()
  const shouldRead = Boolean(member?.hasMealRestriction) && isEnabled
  const query = useQuery({
    ...teamMemberMealsQueryOptions(eventId, member?.id ?? "", openingId),
    enabled: shouldRead,
  })
  const meals: TeamMemberMeals | undefined = query.data
  return {
    meals,
    /** The member has restrictions the form does not hold yet: it must not be saved without them. */
    isMissing: shouldRead && !meals,
    error: shouldRead && !meals ? query.error : null,
    retry: () => void query.refetch(),
  }
}
