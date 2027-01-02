import { useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import ky, { NetworkError } from "ky"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { SheetData } from "write-excel-file/browser"

import { i18n } from "@/i18n"
import { formatDate, formatDateRange } from "@/lib/date"
import { notify } from "@/lib/notify"
import { ApplicationsPage } from "@/routes/organizer/_app/events/$eventId/-ApplicationsPage"

import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

const { get, patch, apiErrorCode } = vi.hoisted(() => ({
  patch: vi.fn(),
  apiErrorCode: vi.fn(),
  get: vi.fn<
    (
      path: string,
      options?: { searchParams?: URLSearchParams },
    ) => {
      json: () => Promise<unknown>
    }
  >(),
}))
vi.mock("@/lib/api-client", () => ({ api: { get, patch }, apiErrorCode }))
const { writeXlsxFile, saveFile } = vi.hoisted(() => ({
  writeXlsxFile:
    vi.fn<(sheets: { data: SheetData }[]) => { toFile: (name: string) => Promise<void> }>(),
  saveFile: vi.fn<(name: string) => Promise<void>>(),
}))
vi.mock("write-excel-file/browser", () => ({ default: writeXlsxFile }))

// Radix Select scrolls and captures pointers using APIs absent from jsdom.
Element.prototype.hasPointerCapture = () => false
Element.prototype.scrollIntoView = vi.fn()
// Radix tooltips measure their trigger.
globalThis.ResizeObserver = class {
  observe = vi.fn()
  unobserve = vi.fn()
  disconnect = vi.fn()
}
const application = {
  id: "a1",
  firstName: "Jana",
  lastName: "Test",
  birthDate: "2000-01-01",
  gender: "FEMALE",
  individualAccommodation: false,
  email: "jana@example.com",
  phone: "+420 123 456 789",
  variableSymbol: "1000",
  submittedAt: "2027-01-01T12:00:00Z",
  amountDueCzk: 1000,
  amountPaidCzk: 400,
  amountOwedCzk: 600,
  amountOverpaidCzk: 0,
  paymentStatus: "PARTIALLY_PAID",
  terms: [
    {
      id: "t1",
      name: "First",
      startsOn: "2027-07-12",
      endsOn: "2027-07-18",
      status: "CONFIRMED",
      priceCzk: 1000,
    },
    {
      id: "t2",
      name: "Second",
      startsOn: "2027-07-19",
      endsOn: "2027-07-25",
      status: "WAITLISTED",
      priceCzk: 1000,
    },
  ],
}
const occupancyTerms = application.terms.map(({ id, name, startsOn, endsOn }) => ({
  id,
  name,
  startsOn,
  endsOn,
  roomMode: "GENDERED",
  roomCount: 1,
  capacity: 10,
  confirmed: 1,
  free: 9,
  waitlisted: 0,
  byGender: null,
}))
function setup(
  rows: unknown = [application],
  {
    isError = false,
    q,
    occupancy = null,
    initial,
    isAutomatic = false,
    statuses = [],
  }: {
    isError?: boolean
    q?: string
    occupancy?: { terms: unknown[] } | null
    initial?: ApplicationsSearch
    isAutomatic?: boolean
    statuses?: unknown
  } = {},
) {
  get.mockImplementation((path: string) => ({
    json: () =>
      path.endsWith("occupancy")
        ? Promise.resolve({
            eventId: "e1",
            ...occupancy,
            terms: occupancy?.terms ?? occupancyTerms.slice(0, 1),
          })
        : isError
          ? Promise.reject(new Error("Failed"))
          : Promise.resolve(path.endsWith("/terms") ? statuses : rows),
  }))
  const onFiltersChange = vi.fn()
  function Page() {
    const [filters, setFilters] = useState<ApplicationsSearch>(
      initial ?? {
        term: "t1",
        status: "CONFIRMED",
        payment: "UNPAID",
        gender: "FEMALE",
        ...(q ? { q } : {}),
      },
    )
    return (
      <>
        <Outlet />
        <ApplicationsPage
          eventId="e1"
          eventName="Summer camp"
          isAutomatic={isAutomatic}
          filters={filters}
          onFiltersChange={(next, options) => {
            if (options) onFiltersChange(next, options)
            else onFiltersChange(next)
            setFilters(next)
          }}
        />
      </>
    )
  }
  const root = createRootRoute({
    component: Page,
  })
  const route = createRoute({ getParentRoute: () => root, path: "/" })
  const detail = createRoute({
    getParentRoute: () => root,
    path: "/organizer/events/$eventId/applications/$applicationId",
    component: () => <p>Application detail page</p>,
  })
  const router = createRouter({
    routeTree: root.addChildren([route, detail]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return onFiltersChange
}
beforeEach(() => vi.clearAllMocks())
afterEach(() => vi.restoreAllMocks())
describe("ApplicationsPage", () => {
  it("prints the selected term across all pages without carrying screen filters or private fields", async () => {
    const user = userEvent.setup()
    const rows = Array.from({ length: 22 }, (_, index) => ({
      ...application,
      id: `print-${index}`,
      firstName: `Participant ${index + 1}`,
      individualAccommodation: true,
      terms: [{ ...application.terms[0], status: index === 0 ? "ARCHIVED" : "CONFIRMED" }],
    }))
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined)
    setup(rows, { initial: { term: "t1", q: "Participant", page: 2 } })

    const button = await screen.findByRole("button", { name: "Print" })
    await waitFor(() => expect(button).toBeEnabled())
    expect(document.querySelector("[data-print-area]")).toBeNull()
    await user.click(screen.getByRole("button", { name: "More actions" }))
    const [exportItem, printItem] = screen.getAllByRole("menuitem")
    expect(exportItem).toHaveAccessibleName("Export")
    expect(printItem).toHaveAccessibleName("Print")
    await user.click(printItem!)
    await waitFor(() => expect(print).toHaveBeenCalledOnce())

    const area = document.querySelector<HTMLElement>("[data-print-area]")!
    expect(area).toHaveTextContent("Term participant list")
    expect(area).toHaveTextContent("Participants: 22")
    expect(area).toHaveTextContent("Participant 1 Test")
    expect(area).toHaveTextContent("Participant 22 Test")
    expect(area).toHaveTextContent(formatDate(application.birthDate))
    expect(area.querySelectorAll("tbody td [aria-hidden=true]")).toHaveLength(22)
    expect(area).not.toHaveTextContent(/jana@example.com|individual/i)
    expect(get).toHaveBeenCalledWith(
      "organizer/events/e1/applications",
      expect.objectContaining({
        searchParams: new URLSearchParams("termId=t1&status=PARTICIPATING"),
      }),
    )
    fireEvent(window, new Event("afterprint"))
    expect(document.querySelector("[data-print-area]")).toBeNull()
  })

  it("chooses a term for printing without changing the application filters", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined)
    const onFiltersChange = setup([application], {
      occupancy: { terms: occupancyTerms },
      initial: {},
    })
    await screen.findAllByText("Jana Test")
    await userEvent.click(screen.getByRole("button", { name: "Print" }))

    const chooser = await screen.findByRole("dialog", { name: "Term participant list" })
    expect(within(chooser).getByRole("button", { name: /^First · / })).toBeVisible()
    expect(print).not.toHaveBeenCalled()
    await userEvent.click(within(chooser).getByRole("button", { name: /^Second · / }))

    await waitFor(() => expect(print).toHaveBeenCalledOnce())
    expect(document.querySelector("[data-print-area]")).toHaveTextContent("Second ·")
    expect(get).toHaveBeenCalledWith(
      "organizer/events/e1/applications",
      expect.objectContaining({
        searchParams: new URLSearchParams("termId=t2&status=PARTICIPATING"),
      }),
    )
    expect(onFiltersChange).not.toHaveBeenCalled()
    expect(chooser).not.toBeInTheDocument()
  })

  it("prints the only term immediately when no filter is set", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined)
    setup([application], { initial: {} })
    await screen.findAllByText("Jana Test")
    await userEvent.click(screen.getByRole("button", { name: "Print" }))
    await waitFor(() => expect(print).toHaveBeenCalledOnce())
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(document.querySelector("[data-print-area]")).toHaveTextContent("First ·")
  })

  it.each([
    {
      locale: "en",
      action: "Print",
      reason: "Printing is unavailable because this event has no terms.",
    },
    {
      locale: "cs",
      action: "Vytisknout",
      reason: "Tisk není dostupný, protože akce nemá žádné termíny.",
    },
  ])("explains why printing is unavailable in $locale", async ({ locale, action, reason }) => {
    await i18n.changeLanguage(locale)
    try {
      const notifyError = vi.spyOn(notify, "error").mockImplementation(() => "")
      const print = vi.spyOn(window, "print").mockImplementation(() => undefined)
      setup([], { occupancy: { terms: [] }, initial: { term: "old-term" } })
      await userEvent.click(await screen.findByRole("button", { name: action }))
      expect(notifyError).toHaveBeenCalledWith(reason)
      expect(print).not.toHaveBeenCalled()
    } finally {
      await i18n.changeLanguage("en")
    }
  })

  it("explains why printing is unavailable offline", async () => {
    const notifyError = vi.spyOn(notify, "error").mockImplementation(() => "")
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined)
    setup()
    await screen.findAllByText("Jana Test")
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false)

    await userEvent.click(screen.getByRole("button", { name: "Print" }))

    expect(notifyError).toHaveBeenCalledWith("Printing is unavailable while you are offline.")
    expect(print).not.toHaveBeenCalled()
  })

  it("explains the failed term load and retries it", async () => {
    const notifyError = vi.spyOn(notify, "error").mockImplementation(() => "")
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined)
    setup()
    const initialGet = get.getMockImplementation()!
    const loadTerms = vi.fn<() => Promise<unknown>>().mockRejectedValue(new Error("Unavailable"))
    get.mockImplementation((path: string) =>
      path.endsWith("occupancy") ? { json: loadTerms } : initialGet(path),
    )
    await screen.findAllByText("Jana Test")
    expect(loadTerms).toHaveBeenCalledOnce()

    await userEvent.click(screen.getByRole("button", { name: "Print" }))

    expect(notifyError).toHaveBeenCalledWith(
      "Printing is unavailable because the terms could not be loaded.",
    )
    expect(loadTerms).toHaveBeenCalledTimes(2)
    expect(print).not.toHaveBeenCalled()
  })

  it("only reports the status while terms are still loading", async () => {
    const notifyInfo = vi.spyOn(notify, "info").mockImplementation(() => "")
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined)
    setup()
    const initialGet = get.getMockImplementation()!
    const terms = Promise.withResolvers<unknown>()
    get.mockImplementation((path: string) =>
      path.endsWith("occupancy") ? { json: () => terms.promise } : initialGet(path),
    )
    await screen.findAllByText("Jana Test")

    await userEvent.click(screen.getByRole("button", { name: "Print" }))

    expect(notifyInfo).toHaveBeenCalledWith("Terms are still loading.")
    expect(print).not.toHaveBeenCalled()
    terms.resolve({ eventId: "e1", terms: occupancyTerms })
  })

  it.each([
    {
      kind: "connection",
      failure: () => Promise.reject(new NetworkError(new Request("http://localhost"))),
      message: "Could not load participants because of a connection error.",
    },
    {
      kind: "server",
      failure: () =>
        ky("http://localhost", {
          fetch: () => Promise.resolve(new Response(null, { status: 503 })),
          retry: 0,
        }).json(),
      message: "The server returned an error while loading participants.",
    },
  ])(
    "explains a $kind failure while loading participants for print",
    async ({ failure, message }) => {
      const notifyError = vi.spyOn(notify, "error").mockImplementation(() => "")
      const print = vi.spyOn(window, "print").mockImplementation(() => undefined)
      setup()
      const initialGet = get.getMockImplementation()!
      get.mockImplementation((path: string, options?: { searchParams?: URLSearchParams }) =>
        options?.searchParams?.get("status") === "PARTICIPATING"
          ? { json: failure }
          : initialGet(path),
      )
      await screen.findAllByText("Jana Test")
      const button = screen.getByRole("button", { name: "Print" })
      await userEvent.click(button)

      await waitFor(() => expect(notifyError).toHaveBeenCalledWith(message))
      expect(print).not.toHaveBeenCalled()
      expect(document.querySelector("[data-print-area]")).toBeNull()
      expect(button).toBeEnabled()
    },
  )

  function deferPrintRows() {
    const pending = Promise.withResolvers<unknown>()
    const normalRequest = get.getMockImplementation()!
    get.mockImplementation((path: string, options?: { searchParams?: URLSearchParams }) =>
      options?.searchParams?.get("status") === "PARTICIPATING"
        ? { json: () => pending.promise }
        : normalRequest(path, options),
    )
    return pending
  }

  it("uses the prepared list after changing views and sorts by Czech surname then name", async () => {
    setup([application], { initial: {} })
    const pending = deferPrintRows()
    const capturedNames: string[] = []
    const print = vi.spyOn(window, "print").mockImplementation(() => {
      const printed = document.querySelector("[data-print-area]")
      capturedNames.push(
        ...Array.from(
          printed?.querySelectorAll("tbody tr") ?? [],
          (row) => row.children[1]?.textContent ?? "",
        ),
      )
    })
    await userEvent.click(await screen.findByRole("button", { name: "Print" }))
    expect(screen.getByRole("button", { name: "Preparing to print…" })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
    await userEvent.click(screen.getByRole("radio", { name: "Change requests" }))
    await act(() => {
      pending.resolve([
        { ...application, id: "z", firstName: "Adam", lastName: "Žák" },
        { ...application, id: "c2", firstName: "Jana", lastName: "Černá" },
        { ...application, id: "c1", firstName: "Eva", lastName: "Černá" },
      ])
      return pending.promise.then(() => undefined)
    })
    expect(print).toHaveBeenCalledOnce()
    expect(capturedNames).toEqual(["Eva Černá", "Jana Černá", "Adam Žák"])
  })

  it("explains a failed print fetch and re-enables printing", async () => {
    setup([application], { initial: {} })
    const pending = deferPrintRows()
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined)
    const error = vi.spyOn(notify, "error").mockImplementation(() => "")
    await userEvent.click(await screen.findByRole("button", { name: "Print" }))
    await act(() => {
      pending.reject(new Error("Cannot fetch print rows"))
      return pending.promise.catch(() => undefined)
    })
    expect(error).toHaveBeenCalledWith("Could not prepare the checklist for printing")
    expect(screen.getByRole("button", { name: "Print" })).toHaveAttribute("aria-disabled", "false")
    expect(print).not.toHaveBeenCalled()
  })

  it("cancels a pending print when the connection drops", async () => {
    setup([application], { initial: {} })
    const pending = deferPrintRows()
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined)
    const error = vi.spyOn(notify, "error").mockImplementation(() => "")
    await userEvent.click(await screen.findByRole("button", { name: "Print" }))
    fireEvent(window, new Event("offline"))
    expect(error).toHaveBeenCalledWith("Printing is unavailable while you are offline.")
    expect(screen.getByRole("button", { name: "Print" })).toHaveAttribute("aria-disabled", "false")
    fireEvent(window, new Event("online"))
    await act(() => {
      pending.resolve([application])
      return pending.promise.then(() => undefined)
    })
    expect(print).not.toHaveBeenCalled()
  })

  describe("automatic capacity for a selected term (US-27)", () => {
    const figures = (capacity: number, confirmed: number) => ({
      capacity,
      confirmed,
      free: capacity - confirmed,
      waitlisted: 0,
    })
    const shared = {
      id: "t1",
      name: "First",
      startsOn: "2027-07-12",
      endsOn: "2027-07-18",
      roomMode: "SHARED",
      roomCount: 1,
      ...figures(2, 2),
      byGender: null,
    }

    it("shows the shared capacity and lists the oldest receipt before the newest", async () => {
      const older = {
        ...application,
        id: "a2",
        firstName: "Eva",
        submittedAt: "2026-11-17T12:00:00Z",
      }
      setup([application, older], {
        occupancy: { terms: [shared] },
        initial: { term: "t1" },
        isAutomatic: true,
      })
      expect(await screen.findByText("Shared capacity: 2 / 2")).toBeVisible()
      const rows = within(screen.getByRole("list", { name: "Applications" })).getAllByRole(
        "listitem",
      )
      expect(rows[0]).toHaveTextContent("Eva Test")
      expect(rows[1]).toHaveTextContent("Jana Test")
    })

    it("shows only the numbers while a bed is free", async () => {
      const term = { ...shared, ...figures(2, 1) }
      setup([application], {
        occupancy: { terms: [term] },
        initial: { term: "t1" },
        isAutomatic: true,
      })
      const title = await screen.findByText("Shared capacity: 1 / 2")
      expect(title.parentElement).toHaveTextContent(/^Shared capacity: 1 \/ 2$/)
    })

    it("keeps separate pools for women and men", async () => {
      const term = {
        ...shared,
        roomMode: "GENDERED",
        ...figures(100, 98),
        byGender: { FEMALE: figures(50, 50), MALE: figures(50, 48) },
      }
      setup([application], {
        occupancy: { terms: [term] },
        initial: { term: "t1" },
        isAutomatic: true,
      })
      expect(await screen.findByText("Women: 50 / 50 · Men: 48 / 50")).toBeVisible()
      expect(screen.getByText(/Women’s capacity is full/)).toBeVisible()
    })

    it.each([
      ["SHARED", "Shared capacity: 10 / 10"],
      ["GENDERED", "Women: 10 / 10 · Men: 10 / 10"],
    ])("counts the team's bed as occupied (%s)", async (roomMode, numbers) => {
      const pool = { ...figures(10, 9), team: 1, free: 0 }
      const byGender = roomMode === "GENDERED" ? { FEMALE: pool, MALE: pool } : null
      const term = { ...shared, ...pool, roomMode, byGender }
      setup([application], {
        occupancy: { terms: [term] },
        initial: { term: "t1" },
        isAutomatic: true,
      })
      expect(await screen.findByText(numbers)).toBeVisible()
    })

    it("keeps the sentence for two full pools in a tooltip opened by click or keyboard", async () => {
      const term = {
        ...shared,
        roomMode: "GENDERED",
        ...figures(20, 20),
        byGender: { FEMALE: figures(10, 10), MALE: figures(10, 10) },
      }
      setup([application], {
        occupancy: { terms: [term] },
        initial: { term: "t1" },
        isAutomatic: true,
      })
      const sentence = "Capacity is full. The next application joins the waitlist."
      const help = await screen.findByRole("button", { name: sentence })
      expect(screen.queryByText(sentence)).not.toBeInTheDocument()
      await userEvent.click(help)
      expect(await screen.findByRole("tooltip")).toHaveTextContent(sentence)
      await userEvent.keyboard("{Escape}")
      help.blur()
      act(() => help.focus())
      expect(await screen.findByRole("tooltip")).toHaveTextContent(sentence)
    })

    // The selected tab names the section, so the h2 is only for screen readers and the one primary
    // action ends the segment row (DESIGN.md, event header).
    it("names the section only for screen readers and ends the segment row with Add application", async () => {
      setup([application])
      const views = await screen.findByRole("radiogroup", { name: "Application views" })
      const add = screen.getByRole("link", { name: "Add application" })
      // The segment sits in its sideways scroll strip, which shares the toolbar row with the actions (F6).
      // Below lg the four views don't fit a phone: a two-column grid instead of the strip.
      const strip = views.parentElement!
      expect(strip).toHaveClass("overflow-x-auto")
      expect(views).toHaveClass("max-lg:grid", "max-lg:grid-cols-2")
      const actions = add.parentElement!.parentElement!
      expect(actions).toHaveClass("lg:justify-end", "lg:ml-auto")
      expect(strip.parentElement).toBe(actions.parentElement)
      expect(strip.parentElement).toHaveClass("lg:flex-row")
      expect(screen.getByRole("heading", { level: 2, name: "Applications" })).toHaveClass("sr-only")
    })

    it("leaves a manual event’s order and heading in place", async () => {
      setup([application], { occupancy: { terms: [shared] }, initial: { term: "t1" } })
      await screen.findAllByText("Jana Test")
      expect(screen.queryByText("Shared capacity: 2 / 2")).not.toBeInTheDocument()
      expect(screen.getByText("Newest first")).toBeVisible()
    })
  })
  describe("individual accommodation (US-38)", () => {
    it("marks the application that asked for individual accommodation", async () => {
      setup([
        { ...application, individualAccommodation: true },
        { ...application, id: "a2", firstName: "Eva", email: "eva@example.com" },
      ])
      await screen.findAllByText("Jana Test")
      expect(screen.getAllByText("Individual accommodation")).toHaveLength(1)
    })

    it("filters the list by individual accommodation, keeping the other filters", async () => {
      const user = userEvent.setup()
      const change = setup([application], { initial: { term: "t1" } })
      await user.click(await screen.findByRole("combobox", { name: "Accommodation" }))
      await user.click(screen.getByRole("option", { name: "Individual" }))
      expect(change).toHaveBeenLastCalledWith({ term: "t1", accommodation: "INDIVIDUAL" })
    })

    it("sends the filter to the server", async () => {
      setup([application], { initial: { accommodation: "INDIVIDUAL" } })
      await screen.findAllByText("Jana Test")
      const calls = get.mock.calls as [string, { searchParams: URLSearchParams }][]
      const listCall = calls.find(([path]) => path.endsWith("/applications"))
      expect(String(listCall?.[1].searchParams)).toBe("accommodation=INDIVIDUAL")
    })

    it("says nobody has asked for it when the filter finds nothing", async () => {
      setup([], { initial: { accommodation: "INDIVIDUAL" } })
      expect(
        await screen.findByRole("heading", {
          name: "Nobody has asked for individual accommodation yet",
        }),
      ).toBeVisible()
      expect(screen.getByRole("button", { name: "Clear search and filters" })).toBeVisible()
    })

    it("keeps the general message when other filters are set too", async () => {
      setup([], { initial: { accommodation: "INDIVIDUAL", term: "t1" } })
      expect(
        await screen.findByText("We found no applications matching this selection."),
      ).toBeVisible()
    })
  })

  it("applies a mobile selection immediately and keeps it after closing the panel", async () => {
    const change = setup([application], { q: "Jana" })
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Filters (4)" }))
    const dialog = screen.getByRole("dialog", { name: "Filters" })
    await user.click(within(dialog).getByRole("combobox", { name: "Status" }))
    await user.click(screen.getByRole("option", { name: "Waitlisted" }))
    expect(change).toHaveBeenLastCalledWith({
      term: "t1",
      status: "WAITLISTED",
      payment: "UNPAID",
      gender: "FEMALE",
      q: "Jana",
    })
    expect(screen.getByRole("dialog")).toBeInTheDocument()
    expect(get).toHaveBeenLastCalledWith(
      expect.stringContaining("applications"),
      expect.objectContaining({
        searchParams: new URLSearchParams(
          "q=Jana&termId=t1&status=WAITLISTED&gender=FEMALE&payment=UNPAID",
        ),
      }),
    )
    await user.keyboard("{Escape}")
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(
      within(screen.getByRole("group", { name: "Active filters" })).getByRole("button", {
        name: "Remove filter: Unpaid",
      }),
    ).toBeInTheDocument()
  })

  it("counts active filters and removes individual criteria while preserving the search", async () => {
    const change = setup([application], { q: "Jana" })
    const user = userEvent.setup()
    expect(await screen.findByRole("button", { name: "Filters (4)" })).toBeInTheDocument()
    const chips = screen.getByRole("group", { name: "Active filters" })
    await user.click(within(chips).getByRole("button", { name: "Remove filter: Confirmed" }))
    expect(change).toHaveBeenLastCalledWith({
      term: "t1",
      payment: "UNPAID",
      gender: "FEMALE",
      q: "Jana",
    })
    expect(screen.getByRole("button", { name: "Filters (3)" })).toBeInTheDocument()
    await user.click(within(chips).getByRole("button", { name: "Remove filter: woman" }))
    expect(change).toHaveBeenLastCalledWith({ term: "t1", payment: "UNPAID", q: "Jana" })
    expect(screen.getByRole("searchbox")).toHaveValue("Jana")
    expect(within(chips).getByRole("button", { name: /Remove filter:.*2027/ })).toBeInTheDocument()
  })

  it("opens a modal bottom sheet, clears all criteria immediately and restores trigger focus on close", async () => {
    const change = setup([application], { q: "Jana" })
    const user = userEvent.setup()
    const trigger = await screen.findByRole("button", { name: "Filters (4)" })
    await user.click(trigger)
    const dialog = screen.getByRole("dialog", { name: "Filters" })
    expect(dialog).toHaveAttribute("aria-modal", "true")
    expect(dialog).toHaveClass("bottom-0")
    // Status, payment, term, accommodation and documents.
    expect(within(dialog).getAllByRole("combobox")).toHaveLength(5)
    await user.click(within(dialog).getByRole("button", { name: "Clear filters" }))
    expect(change).toHaveBeenLastCalledWith({})
    expect(within(dialog).getByRole("combobox", { name: "Status" })).toHaveTextContent(
      "All statuses",
    )
    await user.click(within(dialog).getByRole("button", { name: "Show applications" }))
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    // The icon button next to the search (F6) loses its count pill.
    expect(trigger).toHaveAccessibleName("Filters")
    expect(trigger).toHaveTextContent("")
    // ApplicationFilters is `contents`, so the button lays out in the search's row.
    expect(trigger.parentElement).toHaveClass("contents")
    expect(trigger.parentElement!.parentElement).toContainElement(screen.getByRole("searchbox"))
    expect(trigger).toHaveFocus()
    expect(screen.queryByRole("group", { name: "Active filters" })).not.toBeInTheDocument()
    expect(screen.getByRole("searchbox")).toHaveValue("")
  })

  it("searches on every keystroke, preserves filters and clears the search with other filters", async () => {
    const change = setup()
    const input = await screen.findByRole("searchbox", { name: "Search applications" })
    const user = userEvent.setup()
    await user.type(input, "J")
    expect(change).toHaveBeenLastCalledWith(expect.objectContaining({ q: "J" }))
    await user.type(input, "ana Test")
    expect(change).toHaveBeenLastCalledWith({
      term: "t1",
      status: "CONFIRMED",
      payment: "UNPAID",
      gender: "FEMALE",
      q: "Jana Test",
    })
    expect(get).toHaveBeenCalledWith(
      expect.stringContaining("applications"),
      expect.objectContaining({
        searchParams: new URLSearchParams(
          "q=Jana+Test&termId=t1&status=CONFIRMED&gender=FEMALE&payment=UNPAID",
        ),
      }),
    )
    expect(input).toHaveFocus()
    expect(screen.queryByRole("button", { name: "Search" })).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Clear filters" }))
    expect(change).toHaveBeenLastCalledWith({})
    expect(input).toHaveValue("")
  })
  it("restores a URL search and searches variable symbols with leading zeros immediately", async () => {
    const change = setup([application], { q: "old query" })
    const input = await screen.findByRole("searchbox", { name: "Search applications" })
    expect(input).toHaveValue("old query")
    const user = userEvent.setup()
    await user.clear(input)
    await user.type(input, "0048")
    expect(change).toHaveBeenLastCalledWith(expect.objectContaining({ q: "0048" }))
    await user.clear(input)
    expect(change).toHaveBeenLastCalledWith(expect.objectContaining({ q: undefined }))
  })
  it("shows the whole search placeholder (#753)", async () => {
    setup()
    expect(await screen.findByRole("searchbox")).toHaveAttribute("placeholder", "Name, e-mail, VS")
  })
  it("starts at the first page of search results", async () => {
    setup(Array.from({ length: 21 }, (_, index) => ({ ...application, id: `a${index}` })))
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Next page" }))
    expect(screen.getByText("21–21 / 21")).toBeInTheDocument()
    await user.type(screen.getByRole("searchbox"), "jana")
    expect(await screen.findByText("1–20 / 21")).toBeInTheDocument()
  })
  describe("page in the URL (#734)", () => {
    const rows = Array.from({ length: 41 }, (_, index) => ({ ...application, id: `a${index}` }))

    it("writes the 1-based page to the search as a new history step, keeping the filters", async () => {
      const change = setup(rows)
      const user = userEvent.setup()
      await user.click(await screen.findByRole("button", { name: "Next page" }))
      expect(change).toHaveBeenLastCalledWith(
        { term: "t1", status: "CONFIRMED", payment: "UNPAID", gender: "FEMALE", page: 2 },
        { isPush: true },
      )
    })

    it("shows the page the URL holds, as after a reload or a shared link", async () => {
      setup(rows, { initial: { page: 3 } })
      expect(await screen.findByText("41–41 / 41")).toBeInTheDocument()
    })

    it("returns to the first page when a filter or the search changes", async () => {
      const change = setup(rows, { initial: { term: "t1", page: 2 } })
      const user = userEvent.setup()
      await user.type(await screen.findByRole("searchbox"), "j")
      expect(change).toHaveBeenLastCalledWith({ term: "t1", q: "j" })
    })

    it("falls back to the last existing page when the page is past the end", async () => {
      const change = setup(rows, { initial: { page: 9 } })
      expect(await screen.findByText("41–41 / 41")).toBeInTheDocument()
      await waitFor(() => expect(change).toHaveBeenCalledWith({ page: 3 }, { isPush: false }))
    })
  })
  it("passes combined filters, displays all terms and links to the application", async () => {
    setup()
    expect(await screen.findByRole("link", { name: "Jana Test" })).toBeVisible()
    expect(screen.getAllByText("Waitlisted").length).toBeGreaterThan(0)
    expect(screen.getByRole("link", { name: "Jana Test" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/applications/a1",
    )
    const request = get.mock.calls.find(([path]) => String(path).endsWith("applications"))!
    expect(String((request[1] as { searchParams: URLSearchParams }).searchParams)).toBe(
      "termId=t1&status=CONFIRMED&gender=FEMALE&payment=UNPAID",
    )
  })
  describe("application decisions", () => {
    const term = (index: number, status: string, isFull = false) => ({
      ...application.terms[index]!,
      termId: application.terms[index]!.id,
      status,
      startsOn: "2099-07-12",
      endsOn: "2099-07-18",
      owedCzk: 0,
      debtCzk: 0,
      confirmationExceedsCapacity: isFull,
      confirmationNextOccupied: isFull ? 11 : 9,
      capacity: 10,
      occupied: isFull ? 10 : 8,
      confirmationCapacity: 10,
      confirmationOccupied: isFull ? 10 : 8,
      confirmationDueCzk: 1000,
      allowedStatuses: ["CONFIRMED", "WAITLISTED", "CANCELLED"],
      history: [],
      substituteRecords: [],
    })
    const prepare = (views: ReturnType<typeof term>[], isAutomatic = false) =>
      setup([{ ...application, terms: views }], {
        occupancy: { terms: occupancyTerms },
        initial: {},
        isAutomatic,
        statuses: views,
      })

    it("preselects only the terms awaiting evaluation and requires consent for each selected full term", async () => {
      const user = userEvent.setup()
      patch.mockResolvedValue(undefined)
      prepare([term(0, "TO_EVALUATE", true), term(1, "WAITLISTED")])
      await user.click(await screen.findByRole("button", { name: "Confirm" }))
      const dialog = within(
        await screen.findByRole("dialog", { name: "Confirm attendance: Jana Test" }),
      )
      const first = await dialog.findByRole("checkbox", { name: /^First / })
      const second = dialog.getByRole("checkbox", { name: /^Second / })
      const confirm = dialog.getByRole("button", { name: "Confirm" })
      expect(first).toBeChecked()
      expect(second).not.toBeChecked()
      expect(confirm).toBeDisabled()
      await user.click(second)
      await user.click(
        dialog.getByRole("checkbox", {
          name: "I knowingly confirm the application beyond capacity.",
        }),
      )
      expect(confirm).toBeEnabled()
      await user.click(confirm)
      await waitFor(() =>
        expect(patch).toHaveBeenLastCalledWith("organizer/applications/a1/terms/decision", {
          json: {
            status: "CONFIRMED",
            terms: [
              { termId: "t1", expectedFrom: "TO_EVALUATE", confirmOverCapacity: true },
              { termId: "t2", expectedFrom: "WAITLISTED" },
            ],
          },
        }),
      )
    })

    it.each([1, 2])(
      "requires a term choice only when there are multiple waitlisted terms (%s)",
      async (count) => {
        prepare([term(0, "WAITLISTED"), term(1, "WAITLISTED")].slice(0, count))
        await userEvent.click(await screen.findByRole("button", { name: "Confirm" }))
        const dialog = within(
          await screen.findByRole("dialog", { name: "Confirm attendance: Jana Test" }),
        )
        const ready = await dialog.findByRole("button", { name: "Confirm" })
        if (count === 1) expect(ready).toBeEnabled()
        else {
          for (const option of dialog.getAllByRole("checkbox")) expect(option).not.toBeChecked()
          expect(ready).toBeDisabled()
        }
      },
    )

    it("hides confirmation when the server says a waitlisted term is full", async () => {
      prepare([term(0, "WAITLISTED", true)])
      await screen.findByRole("link", { name: "Jana Test" })
      expect(screen.queryByRole("button", { name: "Confirm" })).not.toBeInTheDocument()
    })

    it.each([
      ["CAPACITY_EXCEEDED", "WAITLISTED", "WAITLISTED", true],
      ["INVALID_STATUS_TRANSITION", "TO_EVALUATE", "WAITLISTED", false],
    ] as const)(
      "explains that no terms remain after %s",
      async (code, originalStatus, refreshedStatus, isFull) => {
        const views = [term(0, originalStatus)]
        prepare(views)
        const user = userEvent.setup()
        apiErrorCode.mockReturnValueOnce(code)
        patch.mockImplementationOnce(() => {
          views[0] = term(0, refreshedStatus, isFull)
          return Promise.reject(new Error("The requested change conflicts with the current term"))
        })

        await user.click(await screen.findByRole("button", { name: "Confirm" }))
        const dialog = within(await screen.findByRole("dialog"))
        await user.click(await dialog.findByRole("button", { name: "Confirm" }))

        expect(
          await screen.findByText("There are no longer any terms available for this action."),
        ).toBeVisible()
        expect(
          within(screen.getByRole("dialog")).queryByRole("button", { name: "Confirm" }),
        ).not.toBeInTheDocument()
      },
    )

    it("keeps the rejection explanation open when the application no longer matches the filter", async () => {
      const views = [term(0, "TO_EVALUATE")]
      const rows = [{ ...application, terms: views }]
      setup(rows, {
        occupancy: { terms: occupancyTerms },
        initial: { status: "TO_EVALUATE" },
        statuses: views,
      })
      const user = userEvent.setup()
      apiErrorCode.mockReturnValueOnce("INVALID_STATUS_TRANSITION")
      const message =
        "This change is not possible from the current status of the application in this term."
      patch.mockImplementationOnce(() => {
        views[0] = term(0, "CONFIRMED")
        rows.length = 0
        return Promise.reject(new Error(message))
      })

      await user.click(await screen.findByRole("button", { name: "Confirm" }))
      const dialog = within(await screen.findByRole("dialog"))
      await user.click(await dialog.findByRole("button", { name: "Confirm" }))

      await waitFor(() => expect(screen.queryByText("Jana Test", { selector: "a" })).toBeNull())
      expect(dialog.getByText(message)).toBeVisible()
      expect(dialog.queryByRole("button", { name: "Confirm" })).toBeNull()
      await user.click(dialog.getByRole("button", { name: "Back" }))
      expect(screen.queryByRole("dialog")).toBeNull()
    })

    it("hides decisions in automatic mode, including a waitlisted term with a free bed", async () => {
      prepare([term(0, "WAITLISTED"), term(1, "TO_EVALUATE")], true)
      await screen.findByRole("link", { name: "Jana Test" })
      expect(screen.queryByRole("button", { name: "Confirm" })).not.toBeInTheDocument()
      expect(
        screen.queryByRole("button", { name: "Actions for Jana Test" }),
      ).not.toBeInTheDocument()
    })

    it.each([
      [
        "Put on the waitlist",
        "Put on the waitlist: Jana Test",
        /put on the waitlist for the selected terms/,
      ],
      ["Reject", "Reject application: Jana Test", /rejected for the selected terms/],
    ] as const)("opens a term selection dialog for %s", async (action, title, copy) => {
      prepare([term(0, "TO_EVALUATE"), term(1, "TO_EVALUATE")])
      const user = userEvent.setup()
      await user.click(await screen.findByRole("button", { name: "Actions for Jana Test" }))
      await user.click(await screen.findByRole("menuitem", { name: action }))
      const dialog = within(await screen.findByRole("dialog", { name: title }))
      expect(await dialog.findByText(copy)).toBeVisible()
      const options = dialog.getAllByRole("checkbox")
      expect(options).toHaveLength(2)
      for (const option of options) expect(option).toBeChecked()
    })
  })

  it("shows the place in the waitlist, by gender, and explains the waitlist view", async () => {
    const waiting = (id: string, gender: string, position: number) => ({
      ...application,
      id,
      gender,
      terms: [{ ...application.terms[1], waitlistPosition: position }],
    })
    setup([waiting("a1", "FEMALE", 1), waiting("a2", "MALE", 2)], {
      initial: {
        term: "t2",
        status: "WAITLISTED",
      },
    })
    expect((await screen.findAllByText(/Waitlisted · 1/)).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Waitlisted · 2/).length).toBeGreaterThan(0)
    expect(screen.getByText("Waitlist order")).toBeInTheDocument()
    expect(screen.getByRole("status")).toHaveTextContent(/not a confirmed place/)
  })
  it("opens the waitlist view for the filters of the card Substitutes to resolve (#397)", async () => {
    const waiting = (id: string, gender: string, position: number) => ({
      ...application,
      id,
      gender,
      terms: [{ ...application.terms[1], waitlistPosition: position }],
    })
    setup([waiting("a1", "FEMALE", 1), waiting("a2", "MALE", 2)], {
      initial: {
        status: "WAITLISTED",
        waitlist: "FREE_BED",
      },
    })
    expect((await screen.findAllByText(/Waitlisted · 1/)).length).toBeGreaterThan(0)
    expect(screen.getByRole("radio", { name: "Waitlisted" })).toBeChecked()
    // The free-bed filter is a select of its own, not a loose chip.
    expect(screen.getAllByRole("combobox", { name: "Waitlist" })[0]).toHaveTextContent(
      "Substitutes with a free bed",
    )
    expect(screen.getByRole("status")).toHaveTextContent(/not a confirmed place/)
    const request = get.mock.calls.find(([path]) => String(path).endsWith("applications"))!
    expect(String((request[1] as { searchParams: URLSearchParams }).searchParams)).toBe(
      "status=WAITLISTED&waitlist=FREE_BED",
    )
  })
  it("leaves the free-bed filter of the card when another view is chosen (#397)", async () => {
    const onFilters = setup([application], {
      initial: {
        status: "WAITLISTED",
        waitlist: "FREE_BED",
      },
    })
    await screen.findByRole("radio", { name: "Waitlisted" })
    await userEvent.setup().click(screen.getByRole("radio", { name: "All applications" }))
    expect(onFilters).toHaveBeenLastCalledWith({})
    expect(screen.queryByRole("button", { name: /Substitutes with a free bed/ })).toBeNull()
  })
  it("reveals identifying details from the keyboard without leaving the list", async () => {
    setup([
      application,
      {
        ...application,
        id: "a2",
        birthDate: "2001-02-03",
        gender: "MALE",
        email: "other@example.com",
      },
    ])
    const user = userEvent.setup()
    const list = await screen.findByRole("list", { name: "Applications" })
    const [first, second] = within(list).getAllByRole("listitem")
    const firstTrigger = within(first!).getByRole("button", { name: "Show details · Jana Test" })
    const secondTrigger = within(second!).getByRole("button", { name: "Show details · Jana Test" })

    const received = formatDate(application.submittedAt)
    expect(within(first!).getByText(received, { exact: false })).toBeVisible()
    expect(firstTrigger).toHaveAttribute("aria-expanded", "false")
    expect(within(first!).getByText("jana@example.com")).not.toBeVisible()

    firstTrigger.focus()
    await user.keyboard("{Enter}")
    expect(firstTrigger).toHaveAttribute("aria-expanded", "true")
    expect(within(first!).getByText(received, { exact: false })).toBeVisible()
    await user.click(within(first!).getByText("jana@example.com"))
    expect(firstTrigger).toHaveAttribute("aria-expanded", "true")
    expect(screen.queryByText("Application detail page")).not.toBeInTheDocument()
    expect(within(first!).getByText(formatDate("2000-01-01"), { exact: false })).toBeVisible()
    expect(within(first!).getByRole("link", { name: "Jana Test" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/applications/a1",
    )

    await user.click(secondTrigger)
    expect(within(second!).getByText("other@example.com")).toBeVisible()
    expect(within(second!).getByText(formatDate("2001-02-03"), { exact: false })).toBeVisible()
    expect(screen.queryByText("Application detail page")).not.toBeInTheDocument()
  })
  it("clears search and every filter from an empty result and distinguishes an event with no applications", async () => {
    const change = setup([], { q: "Nobody" })
    expect(
      await screen.findByText("We found no applications matching this selection."),
    ).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole("button", { name: "Clear search and filters" }))
    expect(change).toHaveBeenCalledWith({})
    expect(screen.getByRole("searchbox")).toHaveValue("")
    expect(screen.getByRole("searchbox")).toHaveFocus()
    expect(await screen.findByText("No applications have been received yet.")).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Clear search and filters" }),
    ).not.toBeInTheDocument()
  })
  it("offers retry after a failed request", async () => {
    setup([], { isError: true })
    expect(await screen.findByText("Could not load applications")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Try again/i })).toBeInTheDocument()
  })
  it("offers the five payment states and sends the chosen one to the API", async () => {
    const change = setup([application], { initial: {} })
    const user = userEvent.setup()
    await screen.findByRole("link", { name: "Jana Test" })
    await user.click(screen.getAllByRole("combobox", { name: "Payment status" })[0]!)
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "All payments",
      "With a debt",
      "Nothing due",
      "Unpaid",
      "Partly paid",
      "Paid",
      "Overpaid",
    ])
    await user.click(screen.getByRole("option", { name: "Partly paid" }))
    expect(change).toHaveBeenLastCalledWith({ payment: "PARTIALLY_PAID" })
    expect(get).toHaveBeenLastCalledWith(
      expect.stringContaining("applications"),
      expect.objectContaining({ searchParams: new URLSearchParams("payment=PARTIALLY_PAID") }),
    )
  })
  it.each([600, 0, -100])(
    "offers detail without a payment action when the balance is %s",
    async (amountOwedCzk) => {
      setup([{ ...application, amountOwedCzk }])
      expect(
        await screen.findByRole("link", { name: "Application detail · Jana Test" }),
      ).toHaveAttribute("href", "/organizer/events/e1/applications/a1")
      expect(screen.queryByRole("link", { name: "Record payment" })).not.toBeInTheDocument()
      expect(screen.queryByRole("button", { name: "Record payment" })).not.toBeInTheDocument()
    },
  )
  describe("clickable row", () => {
    it("opens the detail when the row is clicked", async () => {
      setup([application], { initial: {} })
      const row = (await screen.findByRole("link", { name: "Jana Test" })).closest("li")!
      await userEvent.setup().click(within(row).getByText("Confirmed", { exact: true }))
      expect(await screen.findByText("Application detail page")).toBeInTheDocument()
    })
    it("shows an overpayment as a triangle that opens its amount, not the detail", async () => {
      setup(
        [
          {
            ...application,
            amountOwedCzk: 0,
            amountOverpaidCzk: 500,
            paymentStatus: "OVERPAID",
          },
        ],
        { initial: {} },
      )
      const row = (await screen.findByRole("link", { name: "Jana Test" })).closest("li")!
      expect(within(row).getByText("Paid", { exact: true })).toBeVisible()
      expect(within(row).queryByText("Overpaid")).not.toBeInTheDocument()
      await userEvent
        .setup()
        .click(within(row).getByRole("button", { name: /^Overpayment: CZK\s500$/ }))
      expect(await screen.findByRole("tooltip")).toHaveTextContent(/Overpayment: CZK\s500/)
      expect(screen.queryByText("Application detail page")).not.toBeInTheDocument()
    })
    it("keeps the detail link as the keyboard path", async () => {
      setup([application], { initial: {} })
      const user = userEvent.setup()
      const link = await screen.findByRole("link", { name: "Jana Test" })
      await user.tab()
      link.focus()
      await user.keyboard("{Enter}")
      expect(await screen.findByText("Application detail page")).toBeInTheDocument()
    })
    it("does not open the detail when a row is selected", async () => {
      setup([application], { initial: { status: "TO_EVALUATE" } })
      const user = userEvent.setup()
      await screen.findByRole("link", { name: "Jana Test" })
      const checkbox = screen.getAllByRole("checkbox", {
        name: /Select application: Jana Test/,
      })[0]!
      await user.click(checkbox)
      expect(checkbox).toBeChecked()
      expect(screen.queryByText("Application detail page")).not.toBeInTheDocument()
    })
  })
  it.each([
    ["no terms", { terms: [] }],
    [
      "no rooms",
      {
        terms: [
          {
            id: "t1",
            name: "First",
            roomMode: "GENDERED",
            roomCount: 0,
            startsOn: "2027-07-12",
            endsOn: "2027-07-18",
            capacity: 0,
            confirmed: 0,
            free: 0,
            waitlisted: 0,
            byGender: null,
          },
        ],
      },
    ],
  ])("says the event is unfinished instead of empty with %s", async (_name, occupancy) => {
    setup([], { occupancy, initial: {} })
    expect(await screen.findByText("The event is not finished yet")).toBeInTheDocument()
    expect(screen.queryByText("No applications have been received yet.")).not.toBeInTheDocument()
  })

  describe("queue to evaluate (US-103)", () => {
    const waiting = {
      ...application,
      terms: [
        { ...application.terms[0], status: "TO_EVALUATE" },
        { ...application.terms[1], status: "CONFIRMED" },
      ],
    }

    it("lists who is waiting, oldest first", async () => {
      setup([waiting], { initial: { status: "TO_EVALUATE" } })
      const row = (await screen.findByRole("link", { name: "Jana Test" })).closest("li")!
      expect(within(row).getByRole("link", { name: "Jana Test" })).toBeVisible()
      expect(within(row).getByText("Awaiting evaluation")).toBeInTheDocument()
      expect(screen.getByText("Oldest first")).toBeInTheDocument()
      expect(screen.getByRole("heading", { name: "Applications", level: 2 })).toHaveClass("sr-only")
      const calls = get.mock.calls as [string, { searchParams: URLSearchParams }][]
      const search = calls.find(([path]) => path.endsWith("applications"))![1].searchParams
      expect(search.get("status")).toBe("TO_EVALUATE")
    })

    it.each([
      ["TO_EVALUATE", "Awaiting evaluation"],
      ["WAITLISTED", "Waitlisted"],
    ] as const)("fixes the status filter to the %s view", async (status, label) => {
      setup([waiting], { initial: { status } })
      const select = (await screen.findAllByRole("combobox", { name: "Status" }))[0]!
      expect(select).toBeDisabled()
      expect(select).toHaveTextContent(label)
      await userEvent.setup().hover(select.parentElement!)
      expect(await screen.findByRole("tooltip")).toHaveTextContent(
        /Status is set by the view above the table/,
      )
    })

    it("clears mobile filters while keeping the evaluation view", async () => {
      const change = setup([waiting], { initial: { status: "TO_EVALUATE", term: "t1" } })
      const user = userEvent.setup()
      await user.click(await screen.findByRole("button", { name: "Filters (1)" }))
      const sheet = within(screen.getByRole("dialog", { name: "Filters" }))
      expect(sheet.getByText(/Status is set by the view above the table/)).toBeVisible()

      await user.click(sheet.getByRole("button", { name: "Clear filters" }))
      expect(change).toHaveBeenLastCalledWith({ status: "TO_EVALUATE" })
      expect(sheet.getByRole("button", { name: "Clear filters" })).toBeDisabled()
    })

    it.each([
      ["TO_EVALUATE", "Awaiting evaluation"],
      ["WAITLISTED", "Waitlisted"],
    ] as const)("keeps the %s view when clearing an empty result", async (status, view) => {
      const change = setup([], { initial: { status, payment: "UNPAID" } })
      const reset = await screen.findByRole("button", { name: "Clear search and filters" })
      await userEvent.setup().click(reset)

      expect(change).toHaveBeenLastCalledWith({ status })
      expect(screen.getByRole("radio", { name: view })).toBeChecked()
      expect(screen.getByRole("searchbox")).toHaveFocus()
      expect(screen.queryByRole("button", { name: "Clear search and filters" })).toBeNull()
    })

    it("says so when nothing waits", async () => {
      setup([], { initial: { status: "TO_EVALUATE" } })
      expect(await screen.findByText("All applications are evaluated.")).toBeInTheDocument()
    })

    it("keeps All applications lit for a status picked in the filter, and clears it on a press", async () => {
      const change = setup([application], { initial: { status: "CONFIRMED" } })
      const user = userEvent.setup()
      const all = await screen.findByRole("radio", { name: "All applications" })
      expect(all).toBeChecked()
      await user.click(all)
      expect(change).toHaveBeenLastCalledWith({})
    })

    it("opens the queue from the view chips", async () => {
      const change = setup([application], { initial: {} })
      const user = userEvent.setup()
      await user.click(await screen.findByRole("radio", { name: "Awaiting evaluation" }))
      expect(change).toHaveBeenLastCalledWith({ status: "TO_EVALUATE" })
    })
  })
})

/** A confirmed / waitlisted / cancelled term per index, one week each. */
const manyTerms = (count: number) =>
  Array.from({ length: count }, (_, index) => {
    const start = new Date(Date.UTC(2027, 0, 1 + index * 7))
    const end = new Date(Date.UTC(2027, 0, 7 + index * 7))
    return {
      id: `t${index}`,
      name: `Term ${index}`,
      startsOn: start.toISOString().slice(0, 10),
      endsOn: end.toISOString().slice(0, 10),
      status: (["CONFIRMED", "WAITLISTED", "CANCELLED"] as const)[index % 3],
      priceCzk: 1000,
    }
  })

describe("ApplicationsPage with a lot of content (#726, #727)", () => {
  const longName = "Maximiliána-Alexandra-Hohenlohe-Schillingsfürstová-".repeat(2)
  const longEmail = `${"a".repeat(100)}@${"b".repeat(40)}.example.com`

  it("lets a long name and e-mail wrap inside a bounded participant column (#726)", async () => {
    setup([{ ...application, firstName: longName, lastName: "Novák", email: longEmail }], {
      initial: {},
    })
    const trigger = (await screen.findAllByRole("button", { name: new RegExp(longName) }))[0]!
    const name = screen.getByRole("link", { name: `${longName} Novák` })
    expect(name).toHaveClass("wrap-anywhere")
    await userEvent.setup().click(trigger)
    const email = screen.getAllByText(longEmail)[0]!
    expect(email.closest(".wrap-anywhere")).not.toBeNull()
  })

  it("collapses a hundred terms to three, a summary and a button to show them all (#727)", async () => {
    const user = userEvent.setup()
    setup([{ ...application, terms: manyTerms(100) }], { initial: {} })
    const toggle = (await screen.findAllByRole("button", { name: "Show all (100)" }))[0]!
    const list = document.getElementById(toggle.getAttribute("aria-controls")!)!
    expect(toggle).toHaveAttribute("aria-expanded", "false")
    expect(list.children).toHaveLength(3)
    expect(
      screen.getAllByText(/\+ 97 more terms: .*confirmed.*waitlisted.*cancelled/)[0]!,
    ).toBeVisible()
    await user.click(toggle)
    expect(toggle).toHaveAttribute("aria-expanded", "true")
    expect(list.children).toHaveLength(100)
    await user.click(screen.getAllByRole("button", { name: "Show fewer" })[0]!)
    expect(list.children).toHaveLength(3)
  })

  it("keeps a row with up to three terms as it was, without a summary (#727)", async () => {
    setup([{ ...application, terms: manyTerms(3) }], { initial: {} })
    await screen.findByRole("link", { name: "Jana Test" })
    expect(screen.queryByRole("button", { name: /Show all/ })).not.toBeInTheDocument()
  })

  it("always shows the term the list is filtered by, even when it is the 77th (#727)", async () => {
    setup([{ ...application, terms: manyTerms(100) }], { initial: { term: "t77" } })
    const toggle = (await screen.findAllByRole("button", { name: "Show all (100)" }))[0]!
    const list = document.getElementById(toggle.getAttribute("aria-controls")!)!
    expect(list.children).toHaveLength(3)
    expect(list.firstElementChild).toHaveTextContent(
      formatDateRange(manyTerms(100)[77]!.startsOn, manyTerms(100)[77]!.endsOn, {
        shouldShowYear: true,
      }),
    )
  })
})

it("exports every filtered application across pages with the allowed fields", async () => {
  writeXlsxFile.mockReturnValue({ toFile: saveFile })
  const apps = Array.from({ length: 42 }, (_, index) => ({
    ...application,
    id: `a${index}`,
    firstName: `Applicant ${index}`,
    terms: application.terms.map((term) =>
      term.id === "t2" ? { ...term, status: "CANCELLED" } : term,
    ),
    individualAccommodation: true,
    healthNotes: "private health note",
    allergies: "private allergy",
  }))
  setup(apps, { initial: { term: "t2", status: "CANCELLED", page: 2 } })
  await userEvent.click(await screen.findByRole("button", { name: "Export" }))

  await waitFor(() => expect(saveFile).toHaveBeenCalledWith("Applications.xlsx"))
  expect(get).toHaveBeenCalledWith(
    "organizer/events/e1/applications",
    expect.objectContaining({ searchParams: new URLSearchParams("termId=t2&status=CANCELLED") }),
  )
  const data = writeXlsxFile.mock.calls[0]?.[0]?.[0]?.data
  expect(data).toHaveLength(43)
  expect(data?.[0]).toEqual(
    [
      "Name",
      "Date of birth",
      "Term",
      "Application status",
      "Payment status",
      "Amount due",
      "Debt",
      "Received",
      "Variable symbol",
      "E-mail",
      "Phone",
    ].map((value) => ({ value, fontWeight: "bold" })),
  )
  expect(data?.[1]).toEqual([
    "Applicant 0 Test",
    { value: expect.any(Date) as Date, format: "d mmm yyyy" },
    expect.objectContaining({ wrap: true }),
    { value: "Confirmed\nCancelled", wrap: true },
    "Partly paid",
    1000,
    600,
    { value: expect.any(Date) as Date, format: "d mmm yyyy h:mm" },
    "1000",
    "jana@example.com",
    "+420 123 456 789",
  ])
  expect(data?.[1]?.[2]).toHaveProperty("value", expect.stringMatching(/^First[^\n]*\nSecond/))
  expect(data?.at(-1)?.[0]).toBe("Applicant 41 Test")
  expect(JSON.stringify(data)).not.toMatch(/private|individualAccommodation/)
})
