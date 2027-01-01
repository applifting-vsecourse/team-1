import { describe, expect, it } from "vitest"

import type { Catalog, CatalogEvent } from "@/features/catalog/api/catalog"
import {
  eventCountsByOrganization,
  eventsOf,
  groupByOrganization,
  knownOrganizationId,
} from "@/features/catalog/lib/catalog"

const event = (publicToken: string, organizationId: string): CatalogEvent => ({
  publicToken,
  name: publicToken,
  organizationId,
  organizationName: organizationId,
  location: null,
  terms: [],
  termCount: 0,
  fromPriceCzk: null,
  isOpenForApplications: false,
  hasPhoto: false,
})

const catalog: Catalog = {
  organizations: [
    { id: "a", name: "A" },
    { id: "b", name: "B" },
  ],
  events: [event("1", "a"), event("2", "b"), event("3", "a")],
}

describe("eventsOf", () => {
  it("returns all events without an organization", () => {
    expect(eventsOf(catalog, undefined)).toHaveLength(3)
  })

  it("returns only the events of the organization", () => {
    expect(eventsOf(catalog, "a").map((e) => e.publicToken)).toEqual(["1", "3"])
  })
})

describe("knownOrganizationId", () => {
  it("keeps an organization of the catalog and drops any other", () => {
    expect(knownOrganizationId(catalog, "b")).toBe("b")
    expect(knownOrganizationId(catalog, "zzz")).toBeUndefined()
    expect(knownOrganizationId(catalog, undefined)).toBeUndefined()
  })
})

describe("groupByOrganization", () => {
  const organizations = [
    { id: "a", name: "Alfa" },
    { id: "b", name: "Beta" },
  ]
  const events = [{ organizationId: "b" }, { organizationId: "b" }] as CatalogEvent[]

  it("leaves out an organization without events", () => {
    expect(groupByOrganization(organizations, events)).toEqual([{ id: "b", name: "Beta", events }])
  })

  it("counts the events of each organization", () => {
    expect(eventCountsByOrganization(events)).toEqual(new Map([["b", 2]]))
  })
})
