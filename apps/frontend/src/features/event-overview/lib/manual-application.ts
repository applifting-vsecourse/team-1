import type { TFunction } from "i18next"
import type { FieldErrors, UseFormReturn } from "react-hook-form"
import { z } from "zod"

import { apiErrorCode } from "@/lib/api-client"
import {
  contactEmailSchema,
  createParticipantSchema,
  genderSchema,
  phoneSchema,
} from "@/lib/participant-schema"
import { normalizePhone } from "@/lib/phone"

import type { ManualApplicationInput } from "@/features/event-overview/api/manualApplication"
import type { OccupancyFigures, TermOccupancy } from "@/features/event-overview/api/occupancy"

const STATUSES = ["CONFIRMED", "WAITLISTED"] as const
export type ManualTermStatus = (typeof STATUSES)[number]

export const createManualApplicationSchema = (t: TFunction<["eventOverview", "common"]>) =>
  createParticipantSchema({
    firstNameRequired: t("manual.nameRequired"),
    lastNameRequired: t("manual.nameRequired"),
    birthDateInvalid: t("manual.invalidDate"),
    accommodationRequestTooLong: t("manual.noteTooLong"),
  }).safeExtend({
    gender: genderSchema(t("manual.chooseGender")),
    phone: phoneSchema(t("manual.invalidPhone")),
    email: contactEmailSchema(t("manual.invalidEmail")),
    consent: z.boolean().refine((isConsented) => isConsented, t("manual.consentRequired")),
    statuses: z
      .record(z.string(), z.enum(STATUSES).optional())
      .refine((statuses) => Object.values(statuses).some(Boolean), t("manual.selectTerms")),
  })

export type ManualApplicationValues = z.output<ReturnType<typeof createManualApplicationSchema>>
/** What the organizer is still filling in: no gender is chosen yet. */
export type ManualApplicationDraft = Omit<
  z.input<ReturnType<typeof createManualApplicationSchema>>,
  "gender"
> & {
  gender?: ManualApplicationValues["gender"]
}

export const emptyManualApplication: ManualApplicationDraft = {
  firstName: "",
  lastName: "",
  pronouns: "",
  birthDate: "",
  individualAccommodation: false,
  accommodationRequest: "",
  email: "",
  phone: "",
  consent: false,
  statuses: {},
}

export type ManualTermOption = {
  id: string
  name: string | null
  startsOn: string
  endsOn: string
  priceCzk: number
}

/** What the draft and the request share: which term gets which status. */
export type ManualStatuses = Record<string, ManualTermStatus | undefined>

/** What the API gets: the terms in the order of the event, the optional details only when filled in. */
export function toManualApplicationInput(
  values: ManualApplicationValues,
  terms: ManualTermOption[],
): ManualApplicationInput {
  return {
    firstName: values.firstName,
    lastName: values.lastName,
    ...(values.pronouns ? { pronouns: values.pronouns } : {}),
    birthDate: values.birthDate,
    gender: values.gender,
    email: values.email,
    phone: normalizePhone(values.phone),
    consent: true,
    // The note belongs to the request: without it none is sent.
    ...(values.individualAccommodation
      ? {
          individualAccommodation: true,
          accommodationRequest: values.accommodationRequest.trim() || null,
        }
      : {}),
    terms: terms.flatMap((term) => {
      const status = values.statuses[term.id]
      return status ? [{ termId: term.id, status }] : []
    }),
  }
}

/** The beds a participant of the gender competes for: the gender's own, or all of a shared term. */
export function bedFigures(
  occupancy: TermOccupancy[] | undefined,
  termId: string,
  gender: ManualApplicationValues["gender"] | undefined,
): OccupancyFigures | null {
  const row = occupancy?.find((item) => item.id === termId)
  return gender && row ? (row.byGender?.[gender] ?? row) : null
}

/** The terms to confirm in that have no free bed left for the participant. */
export function termsOverCapacity(
  terms: ManualTermOption[],
  statuses: ManualStatuses,
  gender: ManualApplicationValues["gender"] | undefined,
  occupancy: TermOccupancy[] | undefined,
): ManualTermOption[] {
  return terms.filter((term) => {
    if (statuses[term.id] !== "CONFIRMED") return false
    const figures = bedFigures(occupancy, term.id, gender)
    return figures !== null && figures.free < 1
  })
}

/** The statuses with the participant waitlisted in the given terms; the other terms stay as they are. */
export const waitlistedIn = (
  terms: ManualTermOption[],
  statuses: ManualStatuses,
): ManualStatuses => ({
  ...statuses,
  ...Object.fromEntries(terms.map(({ id }) => [id, "WAITLISTED" as const])),
})

/** The chosen terms with their status and what is due: only a confirmed term is paid for. */
export function manualApplicationSummary(terms: ManualTermOption[], statuses: ManualStatuses) {
  const chosen = terms.flatMap((term) => {
    const status = statuses[term.id]
    return status ? [{ term, status, dueCzk: status === "CONFIRMED" ? term.priceCzk : 0 }] : []
  })
  return { chosen, totalCzk: chosen.reduce((sum, { dueCzk }) => sum + dueCzk, 0) }
}

export const isCapacityExceeded = (error: unknown): boolean =>
  apiErrorCode(error) === "CAPACITY_EXCEEDED"

/** The attributes that tie a field to its message (`ManualFieldError`), empty while it is valid. */
export const manualFieldA11y = (
  errors: FieldErrors<ManualApplicationDraft>,
  name: keyof ManualApplicationDraft,
  errorId: string = name,
) => ({
  "aria-invalid": errors[name] ? true : undefined,
  "aria-describedby": errors[name]
    ? `manual-${errorId.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}-error`
    : undefined,
})

export type ManualApplicationFormApi = UseFormReturn<
  ManualApplicationDraft,
  unknown,
  ManualApplicationValues
>
