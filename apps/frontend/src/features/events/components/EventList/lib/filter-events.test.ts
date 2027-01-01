import { describe, expect, it } from "vitest"

import { filterEvents, filtersKey, type EventFilters } from "./filter-events"

const event = (name: string, organizationId: string, isOpen: boolean) => ({
  name,
  organizationId,
  applicationsOpen: isOpen,
  allTermsStarted: false,
  registrationLaunchedAt: null,
  registrationPaused: false,
})
const lipno = event("Kemp Lipno", "o1", true)
const brno = event("Víkend Brno", "o2", false)
const noFilter: EventFilters = { query: "", status: "all", organizationId: "all" }
const shown = (patch: Partial<EventFilters>) =>
  filterEvents([lipno, brno], { ...noFilter, ...patch })

describe("filterEvents", () => {
  it("shows everything without a filter", () => {
    expect(shown({})).toEqual([lipno, brno])
  })

  it("narrows the events by name, status and organization", () => {
    expect(shown({ query: "  LIPNO " })).toEqual([lipno])
    expect(shown({ status: "open" })).toEqual([lipno])
    expect(shown({ status: "closed" })).toEqual([brno])
    expect(shown({ organizationId: "o2" })).toEqual([brno])
    expect(shown({ organizationId: "o2", status: "open" })).toEqual([])
  })
})

describe("filtersKey", () => {
  it("ignores spaces and letter case around the same search", () => {
    expect(filtersKey({ ...noFilter, query: " Lipno" })).toBe(
      filtersKey({ ...noFilter, query: "lipno" }),
    )
  })
})
