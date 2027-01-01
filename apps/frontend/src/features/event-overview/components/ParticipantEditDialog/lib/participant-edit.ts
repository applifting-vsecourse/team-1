import type { TFunction } from "i18next"
import type { UseFormReturn } from "react-hook-form"
import { type z } from "zod"

import { createParticipantSchema, phoneSchema } from "@/lib/participant-schema"
import { normalizePhone } from "@/lib/phone"

import type {
  EditApplicationInput,
  PaymentApplication,
} from "@/features/event-overview/api/payments"

export type EditedParticipant = Pick<
  PaymentApplication,
  | "id"
  | "firstName"
  | "lastName"
  | "pronouns"
  | "birthDate"
  | "gender"
  | "email"
  | "phone"
  | "individualAccommodation"
  | "accommodationRequest"
>

export const createParticipantEditSchema = (t: TFunction<"eventOverview">) =>
  createParticipantSchema({
    firstNameRequired: t("editDetails.firstNameRequired"),
    lastNameRequired: t("editDetails.lastNameRequired"),
    birthDateInvalid: t("editDetails.birthDateInvalid"),
    accommodationRequestTooLong: t("editDetails.noteTooLong"),
  }).safeExtend({ phone: phoneSchema(t("editDetails.phoneInvalid")) })

export type ParticipantEditDraft = z.input<ReturnType<typeof createParticipantEditSchema>>
export type ParticipantEditValues = z.output<ReturnType<typeof createParticipantEditSchema>>
export type ParticipantEditForm = UseFormReturn<
  ParticipantEditDraft,
  unknown,
  ParticipantEditValues
>

export const participantEditDraft = (application: EditedParticipant): ParticipantEditDraft => ({
  firstName: application.firstName,
  lastName: application.lastName,
  pronouns: application.pronouns ?? "",
  birthDate: application.birthDate,
  phone: application.phone ?? "",
  individualAccommodation: application.individualAccommodation,
  accommodationRequest: application.accommodationRequest ?? "",
})

/** What the API gets; the pronouns only when they changed. */
export function toEditApplicationInput(
  values: ParticipantEditValues,
  application: Pick<EditedParticipant, "pronouns">,
): EditApplicationInput {
  return {
    ...((values.pronouns ?? "") !== (application.pronouns ?? "")
      ? { pronouns: values.pronouns ?? null }
      : {}),
    firstName: values.firstName,
    lastName: values.lastName,
    birthDate: values.birthDate,
    phone: normalizePhone(values.phone),
    individualAccommodation: values.individualAccommodation,
    // The note belongs to the request: without it none is sent.
    accommodationRequest: values.individualAccommodation
      ? values.accommodationRequest.trim() || null
      : null,
  }
}
