import type { MyApplicationTerm } from "@/features/participant/api/applications"

/** What the card needs of a term: the participant's application and the organizer's one both have it. */
export type WishesTerm = Pick<
  MyApplicationTerm,
  "termId" | "name" | "startsOn" | "endsOn" | "roomWishes" | "noRoomWishes"
> & {
  /** `false` once the term is over: the wishes stay visible, nothing can be changed. */
  termEditable?: boolean
  /** „No wishes“ can still be confirmed: nothing entered and the rooms are not published. */
  canDecline?: boolean
}

const MAX_WISHES = 3

/** The saved names spread over the fields of the form. */
export const toNameFields = (saved: string[]) =>
  Array.from({ length: MAX_WISHES }, (_, index) => saved[index] ?? "")

/** What is sent: trimmed names, the empty fields left out. */
export const toWishes = (names: string[]) =>
  names.map((name) => name.trim()).filter((name) => name !== "")
