import { useSyncExternalStore } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { z } from "zod"

import { eventKeys } from "@/lib/queryKeys"

export const eventModulesSchema = z.object({
  payments: z.boolean(),
  documentsLogistics: z.boolean(),
  economics: z.boolean(),
})
/** The paid modules of an event; the base (applications, evaluation, waitlist, accommodation) is always on. */
export type EventModules = z.infer<typeof eventModulesSchema>
export type EventModule = keyof EventModules

/** The paid modules in the order the forms list them (the base is not a module of its own). */
export const EVENT_MODULE_LIST: EventModule[] = ["payments", "documentsLogistics", "economics"]

export const ALL_MODULES_ON: EventModules = {
  payments: true,
  documentsLogistics: true,
  economics: true,
}

export const NO_OPTIONAL_MODULES: EventModules = {
  payments: false,
  documentsLogistics: false,
  economics: false,
}

/** Prices per participant in whole CZK, without VAT (D-321); the same as in the backend's `event-fee.ts`. */
export const MODULE_PRICES_CZK = {
  base: 30,
  payments: 15,
  documentsLogistics: 15,
  economics: 20,
} as const satisfies Record<"base" | EventModule, number>

/** What a participant costs with the base and every paid module on. */
export const ALL_MODULES_PRICE_CZK = Object.values(MODULE_PRICES_CZK).reduce(
  (sum: number, price) => sum + price,
  0,
)

export function modulesEqual(a: EventModules, b: EventModules): boolean {
  return EVENT_MODULE_LIST.every((module) => a[module] === b[module])
}

/**
 * The modules of an event, read from the event the organizer's event layout has already loaded
 * (it is the only place that fetches it), so any feature can ask without importing another one.
 * Until the event is there every module counts as on, so a section is never hidden for a moment
 * on a page that is about to show it.
 */
export function useEventModules(eventId: string): EventModules {
  const queryClient = useQueryClient()
  // Not useQuery: an observer without a queryFn would replace the real one on the shared query,
  // and the next refetch would fail with „Missing queryFn“.
  const read = () =>
    queryClient.getQueryData<{ modules?: EventModules }>(eventKeys.detail(eventId))?.modules
  const modules = useSyncExternalStore(
    (notify) => queryClient.getQueryCache().subscribe(notify),
    read,
  )
  return modules ?? ALL_MODULES_ON
}

const MODULE_OF_SEGMENT: Record<string, EventModule> = {
  payments: "payments",
  economics: "economics",
  health: "documentsLogistics",
  "health-access": "documentsLogistics",
  transport: "documentsLogistics",
  meals: "documentsLogistics",
  program: "documentsLogistics",
  board: "documentsLogistics",
}

/**
 * The module a page of the event belongs to, from its path (`/organizer/events/<id>/transport/…`);
 * null for the base. A page of an application that lives in a module (`…/applications/<id>/transport`)
 * counts too.
 */
export function moduleOfEventPath(pathname: string): EventModule | null {
  const segments = pathname.split("/").filter(Boolean)
  const after = segments.slice(segments.indexOf("events") + 2)
  if (after[0] === "applications") return after[2] ? (MODULE_OF_SEGMENT[after[2]] ?? null) : null
  return MODULE_OF_SEGMENT[after[0] ?? ""] ?? null
}
