import { QueryClient, QueryClientProvider, useInfiniteQuery } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { formatDateTime } from "@/lib/date"

import { healthAccessLogQueryOptions } from "@/features/event-overview/api/healthAccessLog"
import { HealthAccessLog } from "@/features/event-overview/components/HealthAccessLog"

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { get } }))

const term = { name: "Letní týden", startsOn: "2027-07-12", endsOn: "2027-07-19" }
const entry = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  kind: "VIEWED",
  subject: "HEALTH",
  term: null,
  at: "2026-12-11T08:41:00Z",
  author: "Eva Malá",
  ...over,
})

function Row() {
  const query = useInfiniteQuery(healthAccessLogQueryOptions("a1"))
  return (
    <HealthAccessLog
      applicationId="a1"
      query={query}
    />
  )
}

function setup() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Row />
    </QueryClientProvider>,
  )
}

const open = async () => {
  await userEvent
    .setup()
    .click(await screen.findByRole("button", { name: /Access to health data/ }))
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe("HealthAccessLog", () => {
  it("lists what was done, to which data and by whom, with the total in the row", async () => {
    get.mockReturnValue({
      json: () =>
        Promise.resolve({
          total: 24,
          nextCursor: null,
          items: [
            entry("1"),
            entry("2", { subject: "MEALS", kind: "CHANGED" }),
            entry("3", { subject: "KITCHEN_SUMMARY", kind: "PRINTED", term }),
            entry("4", { subject: "KITCHEN_SUMMARY", kind: "EXPORTED", term: null }),
            entry("5", { kind: "ENTERED", author: "Jana Svobodová" }),
          ],
        }),
    })
    setup()

    expect(await screen.findByText("Entries: 24")).toBeInTheDocument()
    await open()
    const items = within(await screen.findByRole("list")).getAllByRole("listitem")
    expect(get).toHaveBeenCalledWith("organizer/applications/a1/health-access-log", {
      searchParams: {},
    })
    expect(items[0]).toHaveTextContent("Viewed: health restriction")
    expect(items[0]).toHaveTextContent(`${formatDateTime("2026-12-11T08:41:00Z")} · Eva Malá`)
    expect(items[1]).toHaveTextContent("Changed: meal restriction")
    expect(items[2]).toHaveTextContent("Printed: Kitchen summary (Letní týden)")
    expect(items[3]).toHaveTextContent(/^Exported: Kitchen summary(?! \()/)
    expect(items[4]).toHaveTextContent("Entered: health restriction")
    expect(items[4]).toHaveTextContent("Jana Svobodová")
    expect(screen.queryByRole("button", { name: /Show more/ })).not.toBeInTheDocument()
  })

  it("loads the next ten with the cursor of the last page", async () => {
    get
      .mockReturnValueOnce({
        json: () =>
          Promise.resolve({
            total: 11,
            nextCursor: "c10",
            items: Array.from({ length: 10 }, (_, index) => entry(`e${index}`)),
          }),
      })
      .mockReturnValueOnce({
        json: () => Promise.resolve({ total: 11, nextCursor: null, items: [entry("e10")] }),
      })
    setup()
    await open()
    expect(within(await screen.findByRole("list")).getAllByRole("listitem")).toHaveLength(10)

    await userEvent.setup().click(screen.getByRole("button", { name: /Show more/ }))

    expect(await screen.findAllByRole("listitem")).toHaveLength(11)
    expect(get).toHaveBeenLastCalledWith("organizer/applications/a1/health-access-log", {
      searchParams: { cursor: "c10" },
    })
    expect(screen.queryByRole("button", { name: /Show more/ })).not.toBeInTheDocument()
  })

  it("starts over with the newest ten and the button when the row is closed and opened again", async () => {
    const page = (cursor: string | null, from: number, count: number) => ({
      json: () =>
        Promise.resolve({
          total: 12,
          nextCursor: cursor,
          items: Array.from({ length: count }, (_, index) => entry(`e${from + index}`)),
        }),
    })
    get.mockReturnValueOnce(page("c10", 0, 10)).mockReturnValueOnce(page(null, 10, 2))
    setup()
    await open()
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: /Show more \(2 more\)/ }))
    expect(await screen.findAllByRole("listitem")).toHaveLength(12)

    await open()
    await open()

    expect(await screen.findAllByRole("listitem")).toHaveLength(10)
    expect(screen.getByRole("button", { name: /Show more/ })).toBeInTheDocument()
  })

  it("says that nobody has entered or viewed anything yet", async () => {
    get.mockReturnValue({ json: () => Promise.resolve({ total: 0, nextCursor: null, items: [] }) })
    setup()

    expect(await screen.findByText("Entries: 0")).toBeInTheDocument()
    await open()
    expect(
      screen.getByText("Nobody has entered or viewed a health or meal restriction yet."),
    ).toBeInTheDocument()
    expect(screen.queryByRole("list")).not.toBeInTheDocument()
  })

  it("offers a retry when the records cannot be loaded", async () => {
    get.mockReturnValueOnce({ json: () => Promise.reject(new Error("down")) })
    get.mockReturnValueOnce({
      json: () => Promise.resolve({ total: 0, nextCursor: null, items: [] }),
    })
    setup()

    expect(await screen.findByText("Could not load the access records")).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }))
    expect(await screen.findByText("Entries: 0")).toBeInTheDocument()
  })
})
