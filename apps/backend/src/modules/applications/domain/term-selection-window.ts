import { isEditWindowOpen } from "./edit-window"

/** D-137: the first day is closed to applicants, the last day is still open to organizers. */
export function termAcceptsSelection(
  term: { startsOn: Date; endsOn: Date },
  today: Date,
  isOrganizer: boolean,
): boolean {
  return isOrganizer ? isEditWindowOpen(term.endsOn, today) : today < term.startsOn
}
