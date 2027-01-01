import type { RoomMode } from "@/features/events/api/rooms"

/** What the page needs to know about every active term; the route reads it from the occupancy. */
export type AccommodationTerm = {
  id: string
  name: string | null
  startsOn: string
  endsOn: string
  roomMode: RoomMode
  roomCount: number
  byGender: { FEMALE: { free: number }; MALE: { free: number } } | null
}

/**
 * The term the page shows. The view by night offers only the terms that have not ended, so it may
 * show another one than `selectedTerm`, which is what the other views go back to.
 */
export function pickAccommodationTerm(
  terms: AccommodationTerm[],
  termId: string | undefined,
  /** The current day when only ongoing and upcoming terms are offered. */
  today: string | undefined,
) {
  const selectedTerm = terms.find((item) => item.id === termId) ?? terms[0]
  if (today === undefined) return { selectedTerm, selectableTerms: terms, selected: selectedTerm }
  const selectableTerms = terms.filter((item) => item.endsOn >= today)
  return {
    selectedTerm,
    selectableTerms,
    selected: selectableTerms.find((item) => item.id === termId) ?? selectableTerms[0],
  }
}
