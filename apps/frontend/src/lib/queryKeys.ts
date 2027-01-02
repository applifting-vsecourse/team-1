import type { EventModules } from "@/lib/event-modules"

/**
 * Query keys that more than one feature reads or invalidates. Features may not import each other,
 * so the shared roots live here and each feature's own factory (`features/<feature>/api/`) builds on
 * them. Invalidating a key also invalidates every key that starts with it.
 * The session key is in `lib/auth-keys.ts`.
 */

/** Everything the participant area loads. */
export const participantKeys = {
  all: () => ["participant"] as const,
  applications: () => [...participantKeys.all(), "applications"] as const,
  application: (applicationId: string) =>
    [...participantKeys.applications(), applicationId] as const,
}

/** Everything the organizer area loads, events included. */
export const organizerKeys = {
  all: () => ["organizer"] as const,
  applications: () => [...organizerKeys.all(), "applications"] as const,
  application: (applicationId: string) => [...organizerKeys.applications(), applicationId] as const,
}

/** The applications of the participant or of the organizer, by who is looking at them. */
export const applicationsKeyOf = (role: "participant" | "organizer") =>
  role === "participant" ? participantKeys.applications() : organizerKeys.applications()

/**
 * An organizer's events. `all()` is also the key of the list; everything loaded for one event
 * (terms, rooms, occupancy, program, transport, costs, meals) sits under `detail(eventId)`, so one
 * invalidation refreshes the whole event.
 */
export const eventKeys = {
  all: () => [...organizerKeys.all(), "events"] as const,
  detail: (eventId: string) => [...eventKeys.all(), eventId] as const,
  fee: (eventId: string) => [...eventKeys.detail(eventId), "fee"] as const,
  feePreview: (eventId: string, modules: EventModules) =>
    [...eventKeys.detail(eventId), "fee-preview", modules] as const,
}

/** The platform admin's fee overview, per period. */
export const feeKeys = {
  admin: (from: string, to: string) => ["adminFees", from, to] as const,
}

/** What hangs on one application in both areas (its program, its transport). */
export const applicationKeys = {
  all: () => ["applications"] as const,
  detail: (applicationId: string) => [...applicationKeys.all(), applicationId] as const,
  transport: (applicationId: string, role: "participant" | "organizer" = "participant") =>
    [...applicationKeys.detail(applicationId), "transport", role] as const,
}

/** The documents an event asks for, and what one application handed in for them. */
export const documentKeys = {
  event: (eventId: string) => [...eventKeys.detail(eventId), "documents"] as const,
  application: (applicationId: string, role: "participant" | "organizer") =>
    [...applicationKeys.detail(applicationId), "documents", role] as const,
}

/** The organizer's overview of an event: applications, payments, substitutes, change requests. */
export const eventOverviewKeys = {
  all: () => ["eventOverview"] as const,
  /** Who viewed or changed the health and meal restrictions of an application; the meals feature refreshes it too. */
  healthAccessLog: (applicationId: string) =>
    [...eventOverviewKeys.all(), "healthAccessLog", applicationId] as const,
  // Invalidating an application must not refetch a member's history even if their IDs match.
  healthAccessLogPage: (
    owner: { applicationId: string } | { teamMemberId: string },
    page: number,
    upTo?: string,
  ) =>
    "applicationId" in owner
      ? ([...eventOverviewKeys.healthAccessLog(owner.applicationId), page, upTo ?? null] as const)
      : ([
          ...eventOverviewKeys.all(),
          "teamMemberHealthAccessLog",
          owner.teamMemberId,
          page,
          upTo ?? null,
        ] as const),
}

/** The signed-in user's notifications. */
export const notificationKeys = {
  all: () => ["notifications"] as const,
  list: () => [...notificationKeys.all(), "list"] as const,
  unreadCount: () => [...notificationKeys.all(), "unread-count"] as const,
}
