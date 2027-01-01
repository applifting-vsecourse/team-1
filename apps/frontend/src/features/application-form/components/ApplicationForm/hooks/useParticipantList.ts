import { useState } from "react"
import { useFieldArray, type UseFormReturn } from "react-hook-form"

import type {
  ApplicationFormDraft,
  ApplicationFormValues,
  ParticipantDraft,
} from "@/features/application-form/lib/application-form-schema"

const emptyParticipant: ParticipantDraft = {
  firstName: "",
  lastName: "",
  birthDate: "",
  individualAccommodation: false,
  accommodationRequest: "",
  termIds: [],
}

export type RemovedParticipant = { index: number; person: ParticipantDraft }

/**
 * The participants of the form; the one removed last can be put back. It lives above both steps,
 * so the offer to undo survives a visit to the review.
 */
export function useParticipantList(
  form: UseFormReturn<ApplicationFormDraft, unknown, ApplicationFormValues>,
) {
  const [removed, setRemoved] = useState<RemovedParticipant | null>(null)
  const { fields, append, insert, remove } = useFieldArray({
    control: form.control,
    name: "participants",
  })

  return {
    fields,
    removed,
    add: () => append({ ...emptyParticipant }),
    removeAt: (index: number) => {
      setRemoved({ index, person: form.getValues(`participants.${index}`) })
      remove(index)
    },
    undoRemove: ({ index, person }: RemovedParticipant) => {
      insert(index, person)
      setRemoved(null)
    },
    forgetRemoved: () => setRemoved(null),
  }
}
