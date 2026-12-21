import { Locale } from "@/core/email/locale"
import { ApplicationTermStatus } from "@/modules/applications/domain/evaluation"
import { BedGroup } from "@/modules/applications/domain/waitlist"
import { Gender } from "@/shared/domain/gender"

/** One entry of the system log of status changes (US-28): who, when, from which status to which. */
export type StatusChangeEntry = {
  id: string
  kind: "STATUS_CHANGED" | "CREATED_BY_ORGANIZER"
  fromStatus: ApplicationTermStatus
  toStatus: ApplicationTermStatus
  /** Name of the organizer; null when the system changed the status. */
  changedByName: string | null
  changedAt: Date
}

/** Someone named in a record of a filled bed. */
export type SubstitutePerson = {
  applicationId: string
  name: string
  /** Status of the application in the term now, not when the record was written. */
  status: ApplicationTermStatus
}

/**
 * System record of one confirmation from the waitlist (US-105): who was confirmed, who was
 * skipped (waiting ahead of them in the same queue), who did it and when. Read-only.
 */
export type SubstituteRecord = {
  /** Id of the status change the record belongs to. */
  id: string
  termId: string
  /** Queue the confirmed one waited in: their gender, or the one common queue. */
  group: BedGroup
  confirmed: SubstitutePerson
  skipped: SubstitutePerson[]
  /** Name of the organizer; null when the system acted. */
  changedByName: string | null
  changedAt: Date
}

/** An application in a term as the organizer sees it in the detail. */
export type TermStatusDetail = {
  termId: string
  roomName: string | null
  name: string | null
  startsOn: Date
  endsOn: Date
  status: ApplicationTermStatus
  priceCzk: number
  owedCzk: number
  debtCzk: number
  confirmationExceedsCapacity: boolean
  confirmationNextOccupied: number
  capacity: number
  occupied: number
  confirmationCapacity: number
  confirmationOccupied: number
  confirmationDueCzk: number
  /** Current 1-based place in the term and bed group, null unless waitlisted. */
  waitlistPosition: number | null
  history: StatusChangeEntry[]
  /** Records of confirmations from the waitlist in which the application was confirmed or skipped. */
  substituteRecords: SubstituteRecord[]
}

/** Asked for a change of one application in a term. `actorId` is null for the system. */
export type StatusChangeCommand = {
  organizationId: string
  applicationId: string
  termId: string
  to: ApplicationTermStatus
  actorId: string | null
  /** The organizer knowingly confirms beyond the free beds. */
  isOverCapacityConfirmed: boolean
  /**
   * List decisions: the change applies only while the application still has this status,
   * checked under the event lock; otherwise it is refused as an invalid transition, so somebody
   * else's decision made meanwhile is never overwritten.
   */
  expectedFrom?: ApplicationTermStatus
  /** Bulk actions only: the e-mail goes to the queue with the change instead of out at once (#737). */
  isEmailQueued?: boolean
}

export type ApplicationDecisionTerm = {
  termId: string
  expectedFrom: "TO_EVALUATE" | "WAITLISTED"
  confirmOverCapacity?: boolean
}

/** What a stored change leaves behind: enough to e-mail the applicant. */
export type StatusChangeResult = {
  from: ApplicationTermStatus
  to: ApplicationTermStatus
  email: string
  /** Language of the e-mail about the change, not necessarily of the application (D-078). */
  locale: Locale
  eventName: string
  organizationName: string
  /** `null` while the event has payments off (D-320): the e-mail carries no payment details. */
  bankAccount: string | null
  /** The changed term: its name, else its dates. */
  termName: string
  hadPayment?: boolean
  /** Of the participant: the Czech copy of the e-mail is gendered. */
  gender: Gender
  application: {
    number: number
    firstName: string
    lastName: string
    accessToken: string
    /** `name` is the term's label for the e-mail: its name, else its dates. */
    terms: {
      name: string
      termNumber: number
      includedInChange?: boolean
      status: ApplicationTermStatus
      priceCzk: number
    }[]
  }
}

/** An application on the waitlist whose term has started (US-106). */
export type ExpiredWaitlistEntry = {
  organizationId: string
  applicationId: string
  termId: string
}
