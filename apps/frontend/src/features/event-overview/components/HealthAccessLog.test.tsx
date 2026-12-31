import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { formatDateTime } from "@/lib/date"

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

function setup() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <HealthAccessLog applicationId="a1" />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe("HealthAccessLog", () => {
  it("lists what was done, to which data and by whom", async () => {
    get.mockReturnValue({
      json: () =>
        Promise.resolve({
          total: 5,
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

    const items = within(await screen.findByRole("list")).getAllByRole("listitem")
    expect(get).toHaveBeenCalledWith("organizer/applications/a1/health-access-log", {
      searchParams: { page: 1 },
      signal: expect.any(AbortSignal) as AbortSignal,
    })
    const columns = screen.getAllByRole("columnheader").map((cell) => cell.textContent)
    expect(columns).toEqual(["When", "What", "Who"])
    expect(items[0]).toHaveTextContent("Viewed: health restriction")
    expect(items[0]).toHaveTextContent(`${formatDateTime("2026-12-11T08:41:00Z")} · Eva Malá`)
    expect(items[1]).toHaveTextContent("Changed: meal restriction")
    expect(items[2]).toHaveTextContent("Printed: Kitchen summary (Letní týden)")
    expect(items[3]).toHaveTextContent(/^Exported: Kitchen summary(?! \()/)
    expect(items[4]).toHaveTextContent("Entered: health restriction")
    expect(items[4]).toHaveTextContent("Jana Svobodová")
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument()
  })

  it("pages by twenty", async () => {
    const page = (from: number, count: number) => ({
      json: () =>
        Promise.resolve({
          total: 24,
          items: Array.from({ length: count }, (_, index) => entry(`e${from + index}`)),
        }),
    })
    get.mockReturnValueOnce(page(0, 20)).mockReturnValueOnce(page(20, 4))
    setup()
    expect(within(await screen.findByRole("list")).getAllByRole("listitem")).toHaveLength(20)
    expect(screen.getByText("1–20 / 24")).toBeInTheDocument()

    await userEvent.setup().click(screen.getByRole("button", { name: "Page 2" }))

    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(4))
    expect(get).toHaveBeenLastCalledWith("organizer/applications/a1/health-access-log", {
      searchParams: { page: 2, upTo: "e0" },
      signal: expect.any(AbortSignal) as AbortSignal,
    })
  })

  it("does not show the rows of the previous page under the next one", async () => {
    const items = Array.from({ length: 20 }, (_, index) => entry(`e${index}`))
    get
      .mockReturnValueOnce({ json: () => Promise.resolve({ total: 24, items }) })
      // The second page never arrives.
      .mockReturnValueOnce({ json: () => new Promise(() => undefined) })
    setup()
    await screen.findByRole("list")

    await userEvent.setup().click(screen.getByRole("button", { name: "Page 2" }))

    expect(screen.queryByRole("list")).not.toBeInTheDocument()
    expect(screen.getByRole("status")).toBeInTheDocument()
  })

  it("says that nobody has entered or viewed anything yet", async () => {
    get.mockReturnValue({ json: () => Promise.resolve({ total: 0, items: [] }) })
    setup()

    expect(
      await screen.findByText("Nobody has entered or viewed a health or meal restriction yet."),
    ).toBeInTheDocument()
    expect(screen.queryByRole("list")).not.toBeInTheDocument()
  })

  it("offers a retry when the records cannot be loaded", async () => {
    get.mockReturnValueOnce({ json: () => Promise.reject(new Error("down")) })
    get.mockReturnValueOnce({
      json: () => Promise.resolve({ total: 0, items: [] }),
    })
    setup()

    expect(await screen.findByText("Could not load the access records")).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }))
    expect(await screen.findByText(/Nobody has entered/)).toBeInTheDocument()
  })

  /** Answers by the requested page, as the server does; `total` may grow between requests. */
  const serve = (log: { total: number; holdFirstPage?: boolean }) => {
    get.mockImplementation((_: string, { searchParams }: { searchParams: { page: number } }) => ({
      json: () => {
        if (searchParams.page === 1 && log.holdFirstPage) return new Promise(() => undefined)
        const from = (searchParams.page - 1) * 20
        const length = Math.max(0, Math.min(20, log.total - from))
        return Promise.resolve({
          total: log.total,
          items: Array.from({ length }, (_, index) => entry(`e${from + index}`)),
        })
      },
    }))
  }
  const open = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }))
  const lastParams = () => (get.mock.lastCall as [string, { searchParams: object }])[1].searchParams

  it("does not pin the later pages to a row of the page just left", async () => {
    const log = { total: 41, holdFirstPage: false }
    serve(log)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
    render(
      <QueryClientProvider client={client}>
        <HealthAccessLog applicationId="a1" />
      </QueryClientProvider>,
    )
    await screen.findByRole("list")
    await open("Page 3")
    await screen.findByText("41–41 / 41")

    // The first page has left the cache and does not arrive.
    log.holdFirstPage = true
    await open("Page 1")
    await open("Page 2")

    expect(lastParams()).toEqual({ page: 1 })
  })

  it("starts from the first page again once a late write shifts the rows", async () => {
    const log = { total: 22 }
    serve(log)
    setup()
    await screen.findByRole("list")

    // A record with an older time committed after the first page was read.
    log.total = 23
    await open("Page 2")

    expect(await screen.findByText("1–20 / 23")).toBeInTheDocument()
    expect(within(await screen.findByRole("list")).getAllByRole("listitem")).toHaveLength(20)
    await open("Page 2")
    expect(await screen.findByText("21–23 / 23")).toBeInTheDocument()
    expect(lastParams()).toEqual({ page: 2, upTo: "e0" })
  })
})
