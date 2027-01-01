import { normalizePhone } from "@/lib/phone"

import type {
  EditableApplication,
  EditApplicationInput,
} from "@/features/participant/api/applicationEdit"
import type { EditFormInput } from "@/features/participant/components/EditApplicationForm/lib/edit-schema"

/** What the form holds: the server's values, with no value as an empty field. */
export const toFormValues = (application: EditableApplication) => ({
  firstName: application.firstName,
  lastName: application.lastName,
  birthDate: application.birthDate,
  pronouns: application.pronouns ?? "",
  phone: application.phone ?? "",
  individualAccommodation: application.individualAccommodation,
  accommodationRequest: application.accommodationRequest ?? "",
})

const nullableTrimmed = (value: string | null | undefined) => {
  const trimmed = value?.trim()
  return trimmed?.length ? trimmed : null
}

/** The fields the form shows as changed; the checkbox and its note count as one. */
export type ChangedFields = Record<
  Exclude<keyof EditApplicationInput, "individualAccommodation">,
  boolean
>

/** What differs from the saved application once both are trimmed and normalized. */
export function changedFields(initial: EditableApplication, values: EditFormInput): ChangedFields {
  const note = values.individualAccommodation ? nullableTrimmed(values.accommodationRequest) : null
  return {
    firstName: values.firstName.trim() !== initial.firstName,
    lastName: values.lastName.trim() !== initial.lastName,
    birthDate: values.birthDate !== initial.birthDate,
    pronouns: nullableTrimmed(values.pronouns) !== initial.pronouns,
    phone: normalizePhone(values.phone) !== normalizePhone(initial.phone),
    accommodationRequest:
      values.individualAccommodation !== initial.individualAccommodation ||
      note !== initial.accommodationRequest,
  }
}
