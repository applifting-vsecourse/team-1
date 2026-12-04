import { z } from "zod"

import { parseDateInput } from "@/lib/date-input"
import { isValidPhone, normalizePhone } from "@/lib/phone"
import { MAX_PRONOUNS_LENGTH } from "@/lib/pronouns"

/**
 * The participant of an application as every form validates them: the public application, the
 * organizer's manual application, the organizer's edit of the details and the participant's own
 * edit. The server checks the same rules again (`SubmitParticipantDto`, `ManualApplicationRequestDto`,
 * `EditApplicationRequestDto`, `isValidBirthDate`, `shared/domain/accommodation.ts`).
 */
export const GENDERS = ["FEMALE", "MALE"] as const
export type Gender = (typeof GENDERS)[number]

export const MAX_NAME_LENGTH = 100
export const MAX_ACCOMMODATION_NOTE_LENGTH = 2000
export const EARLIEST_BIRTH_DATE = "1900-01-01"

/** The latest date of birth: today as the server counts it (`isValidBirthDate`, a UTC day). */
export const latestBirthDate = (today = new Date()) => today.toISOString().slice(0, 10)

/**
 * Each form shows its own copy, so the messages come from the form. A message is optional only
 * where the control itself never lets the value through (`maxLength`, native `required`).
 */
export type ParticipantMessages = {
  firstNameRequired?: string
  lastNameRequired?: string
  birthDateInvalid: string
  /** Typed text that is not a day at all; without it the date gets `birthDateInvalid`. */
  dateFormat?: string
  pronounsTooLong?: string
  accommodationRequestTooLong: string
}

/** A typed date of birth (`18. 5. 2014`) → ISO; empty, before 1900 and in the future are invalid. */
const birthDateSchema = (messages: ParticipantMessages, today?: Date) =>
  z.string().transform((text, ctx) => {
    const iso = parseDateInput(text)
    if (text.trim() && !iso) {
      ctx.addIssue({ code: "custom", message: messages.dateFormat ?? messages.birthDateInvalid })
      return z.NEVER
    }
    if (!iso || iso < EARLIEST_BIRTH_DATE || iso > latestBirthDate(today)) {
      ctx.addIssue({ code: "custom", message: messages.birthDateInvalid })
      return z.NEVER
    }
    return iso
  })

/**
 * Name, date of birth, pronouns and the request for individual accommodation. Without `today` the
 * date of birth is checked against the day of each validation, so a form left open over midnight
 * still agrees with the server. A form adds what it asks for besides (`gender`, `phone`, terms)
 * with `.safeExtend()`, which keeps the note rule.
 */
export const createParticipantSchema = (messages: ParticipantMessages, today?: Date) =>
  z
    .object({
      firstName: z.string().trim().min(1, messages.firstNameRequired),
      lastName: z.string().trim().min(1, messages.lastNameRequired),
      birthDate: birthDateSchema(messages, today),
      pronouns: z
        .string()
        .trim()
        .max(MAX_PRONOUNS_LENGTH, messages.pronounsTooLong)
        .transform((value) => value || undefined)
        .optional(),
      individualAccommodation: z.boolean(),
      accommodationRequest: z.string(),
    })
    // The note belongs to the request: an unticked box sends none, so its length doesn't matter.
    .refine(
      (participant) =>
        !participant.individualAccommodation ||
        participant.accommodationRequest.length <= MAX_ACCOMMODATION_NOTE_LENGTH,
      {
        path: ["accommodationRequest"],
        message: messages.accommodationRequestTooLong,
        // Shown together with the errors of the other fields, not only once they are fixed.
        when: (payload) =>
          typeof payload.value === "object" &&
          payload.value !== null &&
          typeof (payload.value as { accommodationRequest?: unknown }).accommodationRequest ===
            "string",
      },
    )

export const genderSchema = (message: string) => z.enum(GENDERS, { error: message })

/** Optional; separators are allowed, a filled-in number has to be a phone (`lib/phone`). */
export const phoneSchema = (message: string) =>
  z.string().refine((phone) => isValidPhone(normalizePhone(phone)), message)

/** The contact e-mail of the applicant (the server checks it with `@IsEmail()`). */
export const contactEmailSchema = (message: string) => z.string().trim().email(message)
