import i18n from "i18next"
import { describe, expect, it } from "vitest"

import {
  activeApplicationFilters,
  applicationFilterOptions,
  withoutFilter,
} from "@/features/event-overview/components/ApplicationFilters/lib/application-filters"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

const terms = [{ id: "t1", name: "1. – 7. 7. 2027" }]
const optionsOf = (filters: ApplicationsSearch, hasPayments = true, hasDocuments = false) =>
  applicationFilterOptions({
    t: i18n.getFixedT("en", "eventOverview"),
    filters,
    terms,
    hasPayments,
    hasDocuments,
  })
const keysOf = (filters: ApplicationsSearch, hasPayments?: boolean, hasDocuments?: boolean) =>
  optionsOf(filters, hasPayments, hasDocuments).map(({ key }) => key)

describe("applicationFilterOptions", () => {
  it("offers the free-bed filter only in the waitlist and payments only with the module", () => {
    expect(keysOf({})).toEqual(["term", "status", "payment", "accommodation"])
    expect(keysOf({ status: "WAITLISTED" }, false)).toEqual([
      "term",
      "status",
      "waitlist",
      "accommodation",
    ])
  })

  it("offers the missing documents only with the module", () => {
    expect(keysOf({}, true, true)).toEqual([
      "term",
      "status",
      "payment",
      "accommodation",
      "document",
    ])
  })
})

describe("activeApplicationFilters", () => {
  it("names a chosen filter and leaves out the status the view fixes", () => {
    const filters: ApplicationsSearch = { status: "WAITLISTED", term: "t1" }
    expect(activeApplicationFilters(optionsOf(filters), filters)).toEqual([
      { key: "term", name: "1. – 7. 7. 2027" },
    ])
  })

  it("keeps a term that is no longer offered under the name of its filter", () => {
    const filters: ApplicationsSearch = { term: "deleted" }
    const [term] = optionsOf(filters)
    expect(activeApplicationFilters(optionsOf(filters), filters)).toEqual([
      { key: "term", name: term?.label },
    ])
  })
})

describe("withoutFilter", () => {
  it("removes the key", () => {
    expect(withoutFilter({ term: "t1", q: "eva" }, "term")).toStrictEqual({ q: "eva" })
  })
})
