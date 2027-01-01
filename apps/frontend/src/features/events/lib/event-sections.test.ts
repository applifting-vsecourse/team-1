import { describe, expect, it } from "vitest"

import { moduleOfEventPath, NO_OPTIONAL_MODULES } from "@/lib/event-modules"

import { eventSectionGroups } from "@/features/events/lib/event-sections"

const keys = (modules = NO_OPTIONAL_MODULES) =>
  eventSectionGroups(modules).map((group) => group.map((item) => item.key))

describe("eventSectionGroups", () => {
  it("keeps only the base sections without a module and drops the groups left empty", () => {
    expect(keys()).toEqual([
      ["overview", "applications", "team"],
      ["capacity", "rooms", "terms"],
      ["settings"],
    ])
  })

  it("brings back the sections of each module that is on", () => {
    expect(keys({ ...NO_OPTIONAL_MODULES, payments: true })[0]).toEqual([
      "overview",
      "applications",
      "team",
      "payments",
    ])
    expect(keys({ ...NO_OPTIONAL_MODULES, documentsLogistics: true })).toEqual([
      ["overview", "applications", "team"],
      ["capacity", "meals", "rooms", "terms", "transport"],
      ["program", "board"],
      ["settings"],
    ])
    expect(keys({ ...NO_OPTIONAL_MODULES, economics: true })[0]).toContain("economics")
  })
})

describe("moduleOfEventPath", () => {
  it.each([
    ["/organizer/events/e1/payments", "payments"],
    ["/organizer/events/e1/payments/import", "payments"],
    ["/organizer/events/e1/economics/costs", "economics"],
    ["/organizer/events/e1/applications/a1/transport", "documentsLogistics"],
    ["/organizer/events/e1/applications/a1/health", "documentsLogistics"],
    ["/organizer/events/e1/applications/a1/health-access", "documentsLogistics"],
    ["/organizer/events/e1/meals", "documentsLogistics"],
    ["/organizer/events/e1/applications", null],
    ["/organizer/events/e1/applications/a1", null],
    ["/organizer/events/e1/settings", null],
    ["/organizer/events/e1", null],
  ])("%s → %s", (path, module) => {
    expect(moduleOfEventPath(path)).toBe(module)
  })
})
