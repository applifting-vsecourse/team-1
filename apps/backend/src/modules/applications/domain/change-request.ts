import { ApplicationTermStatus } from "@/modules/applications/domain/evaluation"
import { QueuedEmail, queuedEmailJob } from "@/modules/participants/domain/queued-email"
import { ApplicationChange } from "@/modules/participants/domain/submission-confirmation"

export type ChangeRequest = {
  id: string
  applicationId: string
  eventId: string
  eventName: string
  applicantId: string
  email: string
  locale: "en" | "cs"
  participantName: string
  participantGender: "FEMALE" | "MALE"
  currentTermIds: string[]
  requestedTermIds: string[]
  /** `HEALTH` (US-68): a request to change the health note; the term fields are then empty. */
  kind: "TERMS" | "HEALTH"
  /** Health requests only: the stored note and the requested one ("" = remove). */
  currentHealthNote: string | null
  requestedHealthNote: string | null
  currentPriceCzk: number
  requestedPriceCzk: number
  status: "PENDING" | "APPROVED" | "REJECTED"
  rejectionReason: string | null
  createdAt: Date
  reviewedAt: Date | null
  terms: { id: string; name: string | null; startsOn: Date; endsOn: Date; priceCzk: number }[]
}

export const sameSelection = (left: readonly string[], right: readonly string[]): boolean =>
  left.length === right.length && left.every((id) => right.includes(id))

export const selectionPriceCzk = (
  termIds: readonly string[],
  terms: readonly { id: string; priceCzk: number }[],
): number =>
  termIds.reduce((sum, id) => sum + (terms.find((term) => term.id === id)?.priceCzk ?? 0), 0)

export function termChangeApprovalPolicy(
  eventMode: "AUTOMATIC" | "MANUAL",
  approvedRequest: boolean,
  gender: "FEMALE" | "MALE",
  addedTerms: readonly { freePlaces: { FEMALE: number; MALE: number } }[],
): { evaluationMode: "AUTOMATIC" | "MANUAL"; hasCapacity: boolean } {
  return {
    evaluationMode: approvedRequest ? "AUTOMATIC" : eventMode,
    hasCapacity: !approvedRequest || addedTerms.every((term) => term.freePlaces[gender] > 0),
  }
}

/**
 * E-mail to the applicant about the state of a request to change terms: that it waits for the
 * organizer, or that it was declined. A health request and an approval send nothing here (an
 * approval is reported by the change of the terms).
 */
export function changeRequestStatusEmail(
  request: Pick<
    ChangeRequest,
    "kind" | "status" | "email" | "locale" | "participantName" | "eventName" | "rejectionReason"
  >,
): { dedupeSuffix: "PENDING" | "REJECTED"; email: QueuedEmail } | null {
  const { status } = request
  if (request.kind === "HEALTH" || status === "APPROVED") return null
  return {
    dedupeSuffix: status,
    email: {
      template: "CHANGE_REQUEST_STATUS",
      data: {
        email: request.email,
        locale: request.locale,
        status,
        participantName: request.participantName,
        eventName: request.eventName,
        reason: request.rejectionReason,
      },
    },
  }
}

export function approvedTermChangeEmail(
  organizationId: string,
  { id, eventId, applicationId }: Pick<ChangeRequest, "id" | "eventId" | "applicationId">,
  data: ApplicationChange,
) {
  return queuedEmailJob(
    { organizationId, eventId, applicationId },
    `change-request-status:${id}:APPROVED`,
    { template: "APPLICATION_CHANGE", data, basis: { applicationId, organizationId } },
  )
}

type TermSelectionEntry = { termNumber: number; status: ApplicationTermStatus }

export function matchesApprovedTermChange(
  announced: readonly (TermSelectionEntry & { includedInChange?: boolean })[],
  current: readonly TermSelectionEntry[],
): boolean {
  const isActive = ({ status }: TermSelectionEntry): boolean =>
    status !== "CANCELLED" && status !== "ARCHIVED"
  const currentByNumber = new Map(current.map(({ termNumber, status }) => [termNumber, status]))
  return (
    announced.filter(isActive).length === current.filter(isActive).length &&
    announced
      .filter((term) => isActive(term) || (term.status === "CANCELLED" && term.includedInChange))
      .every(({ termNumber, status }) => currentByNumber.get(termNumber) === status)
  )
}
