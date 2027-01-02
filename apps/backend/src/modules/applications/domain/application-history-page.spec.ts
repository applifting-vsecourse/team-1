import { HistoryEntry } from "./application-history"
import { pageOfHistory } from "./application-history-page"

/** `count` entries, newest first: `e0` is the newest. */
const entries = (count: number): HistoryEntry[] =>
  Array.from({ length: count }, (_, index) => ({
    kind: "EDIT",
    id: `e${index}`,
    at: new Date(Date.UTC(2026, 10, 30) - index * 60_000),
    author: "Jana Svobodová",
    changes: [],
  }))
const ids = (page: ReturnType<typeof pageOfHistory>) => page?.items.map(({ id }) => id)

describe("pageOfHistory", () => {
  it("cuts the history by twenty and keeps its order", () => {
    const first = pageOfHistory(entries(45), 1)
    expect(first?.total).toBe(45)
    expect(ids(first)).toEqual(entries(20).map(({ id }) => id))
    expect(ids(pageOfHistory(entries(45), 3))).toEqual(["e40", "e41", "e42", "e43", "e44"])
  })

  it("leaves out what happened after the first page was read", () => {
    const page = pageOfHistory(entries(45), 2, "e3")
    expect(page?.total).toBe(42)
    expect(ids(page)?.[0]).toBe("e23")
  })

  it("is empty past the last page", () => {
    expect(pageOfHistory(entries(3), 2)).toEqual({ total: 3, items: [] })
  })

  it("knows no page counted from an entry the history does not have", () => {
    expect(pageOfHistory(entries(3), 1, "other")).toBeNull()
  })
})
