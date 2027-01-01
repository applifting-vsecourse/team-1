import { useEffect, useState } from "react"
import { useWatch, type Control } from "react-hook-form"

import type { PublicTerm } from "@/features/application-form/api/publicEvent"
import {
  canKeepApplicationDrafts,
  clearApplicationDraft,
  isEmptyApplicationDraft,
  loadApplicationDraft,
  saveApplicationDraft,
} from "@/features/application-form/lib/application-draft"
import type {
  ApplicationFormDraft,
  ApplicationFormValues,
} from "@/features/application-form/lib/application-form-schema"

// Read once: what was typed before a reload comes back, the consent never does.
export function useRestoredDraft(draftKey: string | undefined, terms: PublicTerm[]) {
  const [restoredDraft] = useState(() =>
    draftKey
      ? loadApplicationDraft(
          draftKey,
          terms.map((term) => term.id),
        )
      : null,
  )
  return restoredDraft
}

/** Keeps the unsent form under the application link and says whether there is anything to keep. */
export function useDraftAutosave({
  control,
  draftKey,
  isDone,
}: {
  control: Control<ApplicationFormDraft, unknown, ApplicationFormValues>
  draftKey: string | undefined
  isDone: boolean | undefined
}) {
  const draft = useWatch({ control })
  useEffect(() => {
    if (!draftKey) return
    // After a successful submission the saved form is gone for good and must not be written again.
    if (isDone) clearApplicationDraft(draftKey)
    else saveApplicationDraft(draftKey, draft as ApplicationFormDraft)
  }, [draft, draftKey, isDone])
  const [canKeepDraft] = useState(() => Boolean(draftKey) && canKeepApplicationDrafts())
  const hasEntries = !isEmptyApplicationDraft(draft as ApplicationFormDraft)
  const isDraftSaved = canKeepDraft && hasEntries && !isDone
  return { hasEntries, isDraftSaved }
}
