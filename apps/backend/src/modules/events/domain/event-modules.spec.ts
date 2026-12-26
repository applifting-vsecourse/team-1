import {
  areModulesLocked,
  EVENT_MODULES,
  EventModules,
  isModuleChangeAllowed,
  modulesTurnedOff,
  newEventModules,
  NO_OPTIONAL_MODULES,
} from "@/modules/events/domain/event-modules"

const all: EventModules = { payments: true, documentsLogistics: true, economics: true }

describe("event modules", () => {
  it("has no flag for the base, so it cannot be turned off", () => {
    expect(EVENT_MODULES).toEqual(["payments", "documentsLogistics", "economics"])
    expect(Object.keys(NO_OPTIONAL_MODULES)).toEqual([...EVENT_MODULES])
  })

  it("starts a new event without any paid module", () => {
    expect(Object.values(NO_OPTIONAL_MODULES)).toEqual([false, false, false])
  })

  it("gives the free first event every module, whatever was ticked", () => {
    expect(newEventModules(true)).toEqual(all)
    expect(newEventModules(true, NO_OPTIONAL_MODULES)).toEqual(all)
    expect(newEventModules(false)).toEqual(NO_OPTIONAL_MODULES)
    expect(newEventModules(false, all)).toEqual(all)
  })

  it("never turns a module of the free event off", () => {
    const free = { applicationCount: 0, isFree: true }
    expect(areModulesLocked(free)).toBe(true)
    expect(isModuleChangeAllowed(all, NO_OPTIONAL_MODULES, free)).toBe(false)
    expect(isModuleChangeAllowed(NO_OPTIONAL_MODULES, all, free)).toBe(true)
  })

  it("lists only the modules that go from on to off", () => {
    expect(modulesTurnedOff(all, { ...all, payments: false, economics: false })).toEqual([
      "payments",
      "economics",
    ])
    expect(modulesTurnedOff(NO_OPTIONAL_MODULES, all)).toEqual([])
  })

  it("locks once the event has any application", () => {
    expect(areModulesLocked({ applicationCount: 0, isFree: false })).toBe(false)
    expect(areModulesLocked({ applicationCount: 1, isFree: false })).toBe(true)
  })

  it("freezes both directions after billing but accepts unchanged modules", () => {
    const billed = { applicationCount: 0, isFree: false, isBilled: true }
    expect(areModulesLocked(billed)).toBe(true)
    expect(isModuleChangeAllowed(NO_OPTIONAL_MODULES, all, billed)).toBe(false)
    expect(isModuleChangeAllowed(all, NO_OPTIONAL_MODULES, billed)).toBe(false)
    expect(isModuleChangeAllowed(all, { ...all }, billed)).toBe(true)
  })

  it("turns a module on before billing even with applications", () => {
    expect(
      isModuleChangeAllowed(NO_OPTIONAL_MODULES, all, { applicationCount: 12, isFree: false }),
    ).toBe(true)
  })

  it("turns a module off only without applications", () => {
    const next = { ...all, payments: false }
    expect(isModuleChangeAllowed(all, next, { applicationCount: 0, isFree: false })).toBe(true)
    expect(isModuleChangeAllowed(all, next, { applicationCount: 1, isFree: false })).toBe(false)
  })

  it("accepts saving the same modules when the event has applications", () => {
    expect(isModuleChangeAllowed(all, all, { applicationCount: 3, isFree: false })).toBe(true)
  })
})
