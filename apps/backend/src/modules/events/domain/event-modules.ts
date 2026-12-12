/**
 * The paid modules of an event (D-320). The base (applications, evaluation, waitlist, rooms) is
 * always on and has no flag, so it cannot be switched off by construction.
 */
export type EventModules = {
  /** QR payments, payment records, bank statement import, reminders. */
  payments: boolean
  /** Documents, transport, meals, program, noticeboard. */
  documentsLogistics: boolean
  /** Costs, event result, break-even. */
  economics: boolean
}

export type EventModule = keyof EventModules

export const EVENT_MODULES: readonly EventModule[] = ["payments", "documentsLogistics", "economics"]

/** A new event starts with the base only; paid modules are never preselected. */
export const NO_OPTIONAL_MODULES: EventModules = {
  payments: false,
  documentsLogistics: false,
  economics: false,
}

/** Modules that are on now and off in `next`. */
export function modulesTurnedOff(current: EventModules, next: EventModules): EventModule[] {
  return EVENT_MODULES.filter((module) => current[module] && !next[module])
}

/** A module can be turned off only while nobody has applied; every received application counts. */
export function areModulesLocked(counts: { applicationCount: number }): boolean {
  return counts.applicationCount > 0
}

/** Turning a module on is always allowed; turning one off needs an event without applications. */
export function isModuleChangeAllowed(
  current: EventModules,
  next: EventModules,
  counts: { applicationCount: number },
): boolean {
  return modulesTurnedOff(current, next).length === 0 || !areModulesLocked(counts)
}
