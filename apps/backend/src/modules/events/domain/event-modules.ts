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

export const ALL_MODULES_ON: EventModules = {
  payments: true,
  documentsLogistics: true,
  economics: true,
}

/** The free first event has every module (D-322); paid events have what was ticked. */
export function newEventModules(isFree: boolean, requested?: EventModules): EventModules {
  return isFree ? ALL_MODULES_ON : (requested ?? NO_OPTIONAL_MODULES)
}

/** Modules that are on now and off in `next`. */
export function modulesTurnedOff(current: EventModules, next: EventModules): EventModule[] {
  return EVENT_MODULES.filter((module) => current[module] && !next[module])
}

/**
 * A module can be turned off only while nobody has applied (every received application counts),
 * and never in the free event, which has them all (D-322).
 */
export function areModulesLocked(event: {
  applicationCount: number
  isFree: boolean
  isBilled?: boolean
}): boolean {
  return event.isFree || event.applicationCount > 0 || event.isBilled === true
}

/**
 * Turning a module on is allowed, turning one off needs unlocked modules. Once the fee is billed
 * the stored amount rests on the modules as they were, so none changes either way (D-374).
 */
export function isModuleChangeAllowed(
  current: EventModules,
  next: EventModules,
  event: { applicationCount: number; isFree: boolean; isBilled?: boolean },
): boolean {
  const changed = EVENT_MODULES.some((module) => current[module] !== next[module])
  if (event.isBilled && changed) return false
  return modulesTurnedOff(current, next).length === 0 || !areModulesLocked(event)
}
