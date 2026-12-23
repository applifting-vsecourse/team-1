import { useMatchRoute } from "@tanstack/react-router"
import {
  BedDouble,
  Bus,
  CalendarClock,
  CalendarDays,
  ChartColumn,
  ClipboardList,
  Gauge,
  LayoutGrid,
  Megaphone,
  Settings,
  Users,
  Utensils,
  Wallet,
  type LucideIcon,
} from "lucide-react"

import { ROUTES } from "@/app/routes"
import { useEventModules, type EventModule, type EventModules } from "@/lib/event-modules"

const SECTION_ROUTES = {
  overview: ROUTES.organizer.event,
  applications: ROUTES.organizer.eventApplications,
  team: ROUTES.organizer.eventTeam,
  payments: ROUTES.organizer.eventPayments,
  economics: ROUTES.organizer.eventEconomics,
  capacity: ROUTES.organizer.eventCapacity,
  meals: ROUTES.organizer.eventMeals,
  rooms: ROUTES.organizer.eventRooms,
  terms: ROUTES.organizer.eventTerms,
  transport: ROUTES.organizer.eventTransport,
  program: ROUTES.organizer.eventProgram,
  board: ROUTES.organizer.eventBoard,
  settings: ROUTES.organizer.eventSettings,
} as const

type SectionKey = keyof typeof SECTION_ROUTES

export type EventSection = {
  key: SectionKey
  to: (typeof SECTION_ROUTES)[SectionKey]
  icon: LucideIcon
  /** The module that owns the section; without one it belongs to the base and is always shown. */
  module?: EventModule
  /** Only the overview is matched exactly; every other section stays current on its sub-pages. */
  isExact?: true
}

const section = (
  key: SectionKey,
  icon: LucideIcon,
  options: { module?: EventModule; isExact?: true } = {},
): EventSection => ({
  key,
  to: SECTION_ROUTES[key],
  icon,
  ...options,
})

/**
 * The sections of an open event in their groups (navigation A, Figma 27890:4884): the event's
 * work, its logistics, its communication and its settings. The contextual sidebar and the phone's
 * bottom sheet both render these, so the two never differ.
 */
export const EVENT_SECTION_GROUPS: EventSection[][] = [
  [
    section("overview", LayoutGrid, { isExact: true }),
    section("applications", ClipboardList),
    // Figma (Design system v2): Organizační tým · Sekce v postranním panelu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28311-140482
    section("team", Users),
    section("payments", Wallet, { module: "payments" }),
    section("economics", ChartColumn, { module: "economics" }),
  ],
  [
    section("capacity", Gauge),
    section("meals", Utensils, { module: "documentsLogistics" }),
    section("rooms", BedDouble),
    section("terms", CalendarDays),
    section("transport", Bus, { module: "documentsLogistics" }),
  ],
  [
    section("program", CalendarClock, { module: "documentsLogistics" }),
    section("board", Megaphone, { module: "documentsLogistics" }),
  ],
  [section("settings", Settings)],
]

/** The groups without the sections of switched-off modules; a group left empty goes with its separator. */
export function eventSectionGroups(modules: EventModules): EventSection[][] {
  return EVENT_SECTION_GROUPS.map((group) =>
    group.filter((item) => !item.module || modules[item.module]),
  ).filter((group) => group.length > 0)
}

/** The section the current page belongs to; the overview when none matches. */
export function useCurrentEventSection(eventId: string): EventSection {
  const matchRoute = useMatchRoute()
  const modules = useEventModules(eventId)
  const sections = eventSectionGroups(modules).flat()
  return (
    sections.find((item) =>
      matchRoute({ to: item.to, params: { eventId }, fuzzy: !item.isExact }),
    ) ?? sections[0]!
  )
}
