import type { OrganizerEvent } from "@/features/events/api/events"
import {
  getRegistrationStatus,
  type RegistrationStatusFields,
} from "@/features/events/lib/registration-status"

export const STATUS_FILTERS = ["all", "open", "closed"] as const
export type StatusFilter = (typeof STATUS_FILTERS)[number]

export type EventFilters = {
  /** Part of the name. */
  query: string
  status: StatusFilter
  /** An organization, or `all`. */
  organizationId: string
}

const normalize = (query: string): string => query.trim().toLocaleLowerCase()

export function filterEvents<
  T extends RegistrationStatusFields & Pick<OrganizerEvent, "name" | "organizationId">,
>(events: T[], { query, status, organizationId }: EventFilters): T[] {
  const needle = normalize(query)
  return events.filter((event) => {
    const isOpen = getRegistrationStatus(event) === "open"
    return (
      (!needle || event.name.toLocaleLowerCase().includes(needle)) &&
      (status === "all" || isOpen === (status === "open")) &&
      (organizationId === "all" || event.organizationId === organizationId)
    )
  })
}

/** Changes whenever the filters mean something else, so the list starts on its first page again. */
export const filtersKey = ({ query, status, organizationId }: EventFilters): string =>
  `${normalize(query)}|${status}|${organizationId}`
