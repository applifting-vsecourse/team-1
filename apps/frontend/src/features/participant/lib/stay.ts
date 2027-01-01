import { formatDate, formatTime } from "@/lib/date"

import type { MyApplicationTerm } from "@/features/participant/api/applications"

/** What the card needs of a term: the participant's application and the organizer's one both have it. */
export type StayTerm = Pick<
  MyApplicationTerm,
  "termId" | "name" | "startsOn" | "endsOn" | "stay"
> & {
  /** `false` once the term is over: the values stay visible, nothing can be changed. */
  termEditable?: boolean
}

export type StayMode = "view" | "edit" | "confirmDelete"

/** The wall time is shown as it was entered: `Příjezd 13. 7. 2027 v 10:30`. */
export const formatWall = (label: string, wall: string, at: string) =>
  `${label} ${formatDate(wall)} ${at} ${formatTime(wall)}`
