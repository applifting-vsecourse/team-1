import { Prisma } from "@/generated/prisma/client"
import { SeedUser } from "@/scripts/seed/repositories/seed-account.repository"
import { Rng } from "./rng"

export const STRESS_ORGANIZATION_NAME = "Togena stres test"
export const STRESS_PASSWORD = "password-stress"
export const STRESS_ORGANIZER_EMAIL = "stress-organizator@example.com"
export const STRESS_PARTICIPANT_EMAIL = "stress-ucastnik@example.com"
/** Fixed public token of the big event; its presence means the stress data is already there. */
export const STRESS_MARKER_TOKEN = "stress-velka-akce"

/** Volumes of issue #531. The participant ends up with about 90 applications. */
export const VOLUME = {
  bigEventTerms: 100,
  bigEventApplications: 1500,
  /** Waitlisted applicants queued up in the busiest term of the big event. */
  waitlistDepth: 320,
  roomsInBigTerm: 300,
  manualEventTerms: 20,
  manualEventApplications: 500,
  manyEvents: 45,
  /** Separate applications of the participant in the big event. */
  participantApplications: 70,
  participantGroupSize: 5,
  pendingChangeRequests: 15,
  groupSameName: 60,
  unreadNotifications: 400,
  historyChanges: 45,
  programBlocksPerTerm: 40,
} as const

export type StressContext = {
  /** The transaction the whole stress data set is written in. */
  prisma: Prisma.TransactionClient
  rng: Rng
  organizer: SeedUser
  participant: SeedUser
  organizationId: string
}
