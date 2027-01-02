import {
  EVENT_PHOTO,
  type OrganizerEvent,
  type PublicPageInput,
} from "@/features/events/api/events"

// The same rules the server applies (`PublicPageRequestDto`), so a mistake shows under its field.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_PATTERN = /^\+?[0-9][0-9 ()-]{7,18}[0-9]$/

export type PublicPageField = "name" | "description" | "location" | "contactEmail" | "contactPhone"
export type PublicPageError =
  "nameRequired" | "emailInvalid" | "phoneInvalid" | "requiredForCatalog"
export type PublicPageErrors = Partial<Record<PublicPageField, PublicPageError>>

/** What is wrong with the form; empty when it may be sent. The catalog needs description, venue and e-mail. */
export function validatePublicPage(values: PublicPageInput): PublicPageErrors {
  const errors: PublicPageErrors = {}
  const email = values.contactEmail.trim()
  const phone = values.contactPhone.trim()

  if (!values.name.trim()) errors.name = "nameRequired"
  if (email && !EMAIL_PATTERN.test(email)) errors.contactEmail = "emailInvalid"
  if (phone && !PHONE_PATTERN.test(phone)) errors.contactPhone = "phoneInvalid"
  if (values.publishedInCatalog) {
    if (!values.description.trim()) errors.description = "requiredForCatalog"
    if (!values.location.trim()) errors.location = "requiredForCatalog"
    if (!email) errors.contactEmail = "requiredForCatalog"
  }
  return errors
}

type PublicPageEvent = Pick<
  OrganizerEvent,
  "name" | "description" | "location" | "contactEmail" | "contactPhone" | "publishedInCatalog"
>

export const publicPageValues = (event: PublicPageEvent): PublicPageInput => ({
  name: event.name,
  description: event.description ?? "",
  location: event.location ?? "",
  contactEmail: event.contactEmail ?? "",
  contactPhone: event.contactPhone ?? "",
  publishedInCatalog: event.publishedInCatalog,
})

/** Only what differs from the baseline, so a save never overwrites what somebody else changed. */
export const changedValues = (
  values: PublicPageInput,
  baseline: PublicPageInput,
): Partial<PublicPageInput> =>
  Object.fromEntries(
    (Object.keys(values) as (keyof PublicPageInput)[])
      .filter((key) => values[key] !== baseline[key])
      .map((key) => [key, values[key]]),
  )

export const isSamePublicPage = (a: PublicPageInput, b: PublicPageInput): boolean =>
  Object.keys(changedValues(a, b)).length === 0

/** Why the event is not in the catalog. */
export function catalogReason(
  event: Pick<OrganizerEvent, "allTermsStarted" | "publishedInCatalog" | "applicationsOpen">,
) {
  // Started terms outrank every other reason (D-284).
  if (event.allTermsStarted) return "publicPage.allTermsStarted"
  if (event.publishedInCatalog) return "publicPage.catalogAwaitingRegistration"
  return event.applicationsOpen
    ? "publicPage.catalogDirectApplication"
    : "publicPage.catalogUnpublished"
}

/** What is wrong with a chosen photo, before it is sent. */
export function photoProblem(file: Pick<File, "type" | "size">) {
  if (!(EVENT_PHOTO.types as readonly string[]).includes(file.type)) return "invalidType"
  return file.size > EVENT_PHOTO.maxBytes ? "tooLarge" : null
}
