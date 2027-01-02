import {
  healthAccessPageQueryOptions,
  type HealthAccessOwner,
} from "@/features/event-overview/api/healthAccessLog"
import { usePinnedPages } from "@/features/event-overview/hooks/usePinnedPages"

/** The pages of the access records, kept consistent while new records are written. */
export function useHealthAccessPages(owner: HealthAccessOwner) {
  return usePinnedPages((page, upTo) => healthAccessPageQueryOptions(owner, page, upTo))
}
