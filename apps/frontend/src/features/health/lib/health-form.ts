import type { Health } from "@/features/health/api/health"

type HealthDraft = {
  note: string
  hasConsent: boolean
  hasNone: boolean
  isEditing: boolean
}

/** What the participant may do with the form, given what is stored and what is typed. */
export function healthFormState(
  health: Pick<Health, "note" | "editable" | "noRestriction">,
  { note, hasConsent, hasNone, isEditing }: HealthDraft,
) {
  // Filled-in data is read-only; changing it goes through a request to the organizer.
  const isStored = health.note !== null
  const hasNote = note.trim() !== ""
  // No first entry once every term is over; a stored note still changes through a request (D-122).
  const isClosed = !isStored && !health.editable
  // Filling it in needs the consent; clearing a stored note does not.
  const canSave = isClosed
    ? false
    : isStored
      ? isEditing && note.trim() !== health.note?.trim() && (hasNote ? hasConsent : true)
      : hasNone
        ? !health.noRestriction
        : hasNote
          ? hasConsent
          : health.noRestriction
  const isLocked = (isStored && !isEditing) || isClosed

  return { isStored, isClosed, canSave, isLocked }
}
