import type { ErrorCode } from "@/shared/errors/error-code"

/** D-372: an organizer must knowingly confirm an over-capacity assignment. */
export function decideTeamBed({
  freeBeds,
  exceedsTermCapacity,
  isOverCapacityConfirmed,
}: {
  freeBeds: number
  exceedsTermCapacity: boolean
  isOverCapacityConfirmed: boolean
}): { ok: true } | { error: ErrorCode } {
  if (!isOverCapacityConfirmed && (freeBeds <= 0 || exceedsTermCapacity)) {
    return { error: "TEAM_BED_OVER_CAPACITY" }
  }
  return { ok: true }
}
