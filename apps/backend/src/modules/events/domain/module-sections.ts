import { AccountType } from "@/shared/auth/domain/identity"
import { EventModule, EventModules } from "./event-modules"

const owner = {
  payments: "payments",
  economics: "economics",
  meals: "documentsLogistics",
  transport: "documentsLogistics",
  program: "documentsLogistics",
  board: "documentsLogistics",
} as const satisfies Record<string, EventModule>

export type ModuleSection = keyof typeof owner
export const MODULE_SECTIONS = Object.keys(owner) as ModuleSection[]

export function enabledSections(modules: EventModules): ModuleSection[] {
  return MODULE_SECTIONS.filter((section) => modules[owner[section]])
}

export function addedSections(current: EventModules, next: EventModules): ModuleSection[] {
  return enabledSections(next).filter((section) => !current[owner[section]])
}

export type SectionVisits = { newSections: ModuleSection[]; unvisitedSections: ModuleSection[] }

/** An initial module has no marker. Opening it still counts if it is later disabled and re-enabled. */
export function sectionVisits(
  modules: EventModules,
  history: ReadonlyMap<ModuleSection, Date | null>,
): SectionVisits {
  const active = enabledSections(modules)
  return {
    newSections: active.filter((section) => history.get(section) === null),
    unvisitedSections: active.filter((section) => !history.get(section)),
  }
}

export type SectionMember = { id: string; accountType: AccountType }
export type SectionMarker = { userId: string; section: ModuleSection }

export function newSectionMarkers(
  members: SectionMember[],
  sections: ModuleSection[],
): SectionMarker[] {
  return members
    .filter((member) => member.accountType === "ORGANIZER")
    .flatMap(({ id }) => sections.map((section) => ({ userId: id, section })))
}
