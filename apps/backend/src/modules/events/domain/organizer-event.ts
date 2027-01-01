import {
  EvaluationMode,
  isEvaluationModeLocked,
} from "@/modules/applications/domain/evaluation-mode"
import { freeEventId, OrganizationEvents } from "@/modules/applications/domain/event-fee"
import {
  isOpenForApplications,
  missingForApplications,
  MissingForApplications,
} from "@/modules/applications/domain/public-event"
import {
  isRegistrationOverdue,
  type RegistrationLaunch,
} from "@/modules/applications/domain/registration-launch"
import { termAcceptsSelection } from "@/modules/applications/domain/term-selection-window"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { EventBillingStatus } from "@/modules/events/domain/event-billing"
import { areModulesLocked, EventModules } from "@/modules/events/domain/event-modules"
import { SectionVisits } from "@/modules/events/domain/module-sections"
import { RegistrationPause } from "@/modules/events/domain/registration-pause"

/** A term in the event list: its dates, name and how full it is. */
export type EventTermSummary = {
  id: string
  name: string | null
  /** ISO dates, `2027-07-04`. */
  startsOn: string
  endsOn: string
  paymentDueOn: string | null
  roomMode: "GENDERED" | "SHARED"
  roomCount: number
  /** All beds of the term's own rooms (US-99). */
  capacity: number
  confirmedCount: number
}

/** What the repository returns: the event plus the counts the readiness check needs. */
export interface StoredEvent extends RegistrationLaunch, RegistrationPause {
  id: string
  organizationId: string
  organizationName: string
  /** Contact e-mail of the organization; the public page form offers it until the event has its own. */
  organizationContactEmail: string | null
  name: string
  description: string | null
  location: string | null
  contactEmail: string | null
  contactPhone: string | null
  /** Listed in the public catalog (US-122); off until the organizer turns it on. */
  publishedInCatalog: boolean
  /** File name of the page photo; `null` without one. */
  photoFileName: string | null
  publicToken: string
  createdAt: Date
  /** The organization and its event history determine eligibility for the offer. */
  organizationEvents: OrganizationEvents
  termCount: number
  /** Terms still offered that have no room; the application link stays closed while any does. */
  termsWithoutRooms: number
  applicationCount: number
  /** Settlement of the platform fee; once billed the modules are locked (D-374). */
  billingStatus: EventBillingStatus
  evaluationMode: EvaluationMode
  /**
   * The organizer has not chosen or confirmed the mode yet, so `evaluationMode` is only the stored
   * default and must not be shown as chosen (US-560).
   */
  evaluationModePending: boolean
  /** Setup was complete before a later change could close the application link. */
  setupCompleted: boolean
  registrationLaunchBackfilled?: boolean
  /** Paid modules switched on for this event (D-320). */
  modules: EventModules
  /** First day when cancellation rules apply; null means changes happen immediately. */
  cancellationStartsOn: string | null
  /** Free text shown to applicants (US-47); null until the organizer writes it. */
  cancellationTerms: string | null
  /** Days from confirmation within which the price is to be paid (D-099). */
  paymentPeriodDays: number
  isPaymentDateFixed: boolean
  /** Sends the payment reminder by itself after the deadline; off by default. */
  automaticPaymentReminder: boolean
  /** ISO dates, `2027-07-04`: first term start and last term end; null without terms. */
  startsOn: string | null
  endsOn: string | null
  /** Terms that are still offered, in chronological order. */
  terms: EventTermSummary[]
}

export type OrganizerEvent = Omit<StoredEvent, "organizationEvents"> &
  Partial<SectionVisits> & {
    /** The eligible organization's oldest remaining event, with every module (D-365). */
    isFree: boolean
    /** Every offered term has started, so nobody can apply any more (D-271). */
    allTermsStarted: boolean
    registrationOverdue: boolean
    registrationPaused: boolean
    /** Registration has launched and the event meets the form requirements. */
    applicationsOpen: boolean
    /** What the organizer still has to add before it does. */
    missing: MissingForApplications[]
    /** The evaluation mode can no longer be changed (applications are open, US-101). */
    evaluationModeLocked: boolean
    /** A module can no longer be switched off: an application (D-320) or the free event (D-322). */
    modulesLocked: boolean
  }

export type NewEvent = {
  organizationId: string
  name: string
  description: string | null
  location: string | null
  publicToken: string
  modules: EventModules
}

/** Readiness comes only from `applications/domain/public-event` — never recomputed here. */
export function toOrganizerEvent(stored: StoredEvent, now: Date, rollout: string): OrganizerEvent {
  const today = todayInPrague(now)
  const { organizationEvents, ...event } = stored
  const isFree = freeEventId(organizationEvents, rollout) === event.id
  const setup = {
    termCount: event.termCount,
    termsWithoutRooms: event.termsWithoutRooms,
    evaluationModePending: event.evaluationModePending,
  }
  const allTermsStarted =
    event.terms.length > 0 &&
    event.terms.every(
      (term) =>
        !termAcceptsSelection(
          { startsOn: new Date(term.startsOn), endsOn: new Date(term.endsOn) },
          today,
          false,
        ),
    )
  const canOpen = !allTermsStarted && isOpenForApplications(setup)
  return {
    ...event,
    isFree,
    allTermsStarted,
    registrationOverdue: !canOpen && isRegistrationOverdue(event, now),
    registrationPaused: event.registrationPausedAt !== null,
    applicationsOpen: event.registrationLaunchedAt !== null && canOpen,
    missing: missingForApplications(setup),
    evaluationModeLocked: isEvaluationModeLocked({ applicationCount: event.applicationCount }),
    modulesLocked: areModulesLocked({
      applicationCount: event.applicationCount,
      isFree,
      isBilled: event.billingStatus !== "UNBILLED",
    }),
  }
}
