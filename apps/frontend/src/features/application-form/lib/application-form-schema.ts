import type { TFunction } from "i18next"
import { z } from "zod"

import { contactEmailSchema, createParticipantSchema, genderSchema } from "@/lib/participant-schema"
import { MAX_PRONOUNS_LENGTH } from "@/lib/pronouns"

/**
 * One participant: personal data plus the terms they apply for. Contact
 * e-mail and consent are shared by the whole application (docs: US-23).
 *
 * Built per render language so messages follow the UI language; the server
 * validates the same rules again.
 */
export const createApplicationFormSchema = (
  t: TFunction<"applicationForm">,
  today = new Date(),
) => {
  const participant = createParticipantSchema(
    {
      firstNameRequired: t("form.errors.firstNameRequired"),
      lastNameRequired: t("form.errors.lastNameRequired"),
      // Empty, before 1900 and in the future read the same (Figma M03); text that is not a day
      // gets the format hint.
      birthDateInvalid: t("form.errors.birthDateInvalid"),
      dateFormat: t("form.errors.dateFormat"),
      pronounsTooLong: t("form.errors.pronounsTooLong", { max: MAX_PRONOUNS_LENGTH }),
      accommodationRequestTooLong: t("form.errors.accommodationRequestTooLong"),
    },
    today,
  )
    .safeExtend({
      gender: genderSchema(t("form.errors.genderRequired")),
      termIds: z.array(z.string()).min(1, t("form.errors.termsRequired")),
    })
    // An unticked box sends no note (US-38).
    .transform((person) =>
      person.individualAccommodation ? person : { ...person, accommodationRequest: "" },
    )

  return z.object({
    email: contactEmailSchema(t("form.errors.emailInvalid")),
    consent: z.boolean().refine((isConsented) => isConsented, t("form.errors.consentRequired")),
    participants: z.array(participant).min(1),
  })
}

export type ApplicationFormValues = z.infer<ReturnType<typeof createApplicationFormSchema>>
export type ParticipantValues = ApplicationFormValues["participants"][number]

/**
 * What the user is still typing: nothing is chosen in the gender field yet, so
 * it may be missing. Only a complete `ApplicationFormValues` passes validation.
 */
export type ParticipantDraft = Omit<ParticipantValues, "gender"> & {
  gender?: ParticipantValues["gender"]
}
export type ApplicationFormDraft = Omit<ApplicationFormValues, "participants"> & {
  participants: ParticipantDraft[]
}
