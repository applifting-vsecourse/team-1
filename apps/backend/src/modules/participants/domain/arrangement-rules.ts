/**
 * What the participant (and the organizer for them, D-191) can write in a term. One place for
 * both roles, the read of the organizer and the overview of the participant.
 */
type TermState = { status: string; termCancelled: boolean }

/**
 * Statuses in which the application still takes part in the term. Wishes are collected from the
 * moment the application is sent, also for a term still to evaluate and for a substitute (D-270),
 * so they are there once a bed is free.
 */
export const ROOM_WISHES_STATUSES = ["TO_EVALUATE", "CONFIRMED", "WAITLISTED"] as const

/** Roommate wishes: a term the application takes part in that is not cancelled, and no individual accommodation. */
export const canWriteRoomWishes = (term: TermState, individualAccommodation: boolean): boolean =>
  (ROOM_WISHES_STATUSES as readonly string[]).includes(term.status) &&
  !term.termCancelled &&
  !individualAccommodation

/** Later arrival and earlier departure: while the application in the term is not cancelled or archived (US-143). */
export const canWriteStay = (term: TermState): boolean =>
  term.status !== "CANCELLED" && term.status !== "ARCHIVED" && !term.termCancelled
