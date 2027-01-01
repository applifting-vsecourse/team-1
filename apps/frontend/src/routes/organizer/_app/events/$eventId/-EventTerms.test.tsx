import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { format } from "date-fns"
import { afterEach, describe, expect, it, vi } from "vitest"

import { notify } from "@/lib/notify"

import { EventTerms } from "./-EventTerms"

const event = {
  id: "e1",
  organizationId: "o1",
  organizationName: "Kemp Lipno",
  organizationContactEmail: null,
  name: "Letní kemp Lipno 2027",
  description: null,
  location: null,
  contactEmail: null,
  contactPhone: null,
  publishedInCatalog: false,
  photoFileName: null,
  publicToken: "tok",
  createdAt: "2027-01-01T10:00:00.000Z",
  isFree: false,
  termCount: 2,
  startsOn: "2027-07-12",
  endsOn: "2027-08-08",
  applicationsOpen: true,
  allTermsStarted: false,
  evaluationMode: "AUTOMATIC",
  evaluationModePending: false,
  cancellationStartsOn: null,
  cancellationTerms: null,
  paymentPeriodDays: 10,
  isPaymentDateFixed: false,
  automaticPaymentReminder: false,
  evaluationModeLocked: true,
  modules: { payments: true, documentsLogistics: true, economics: true },
  modulesLocked: false,
  hasApplications: false,
  missing: [],
  terms: [],
}
const term = (overrides: object) => ({
  id: "t1",
  eventId: "e1",
  name: "Letní turnus 1",
  startsOn: "2027-07-12",
  endsOn: "2027-07-18",
  priceCzk: 6900,
  roomMode: "GENDERED",
  roomCount: 2,
  capacity: 60,
  confirmedCount: 0,
  teamCount: 0,
  waitlistedCount: 0,
  toEvaluateCount: 0,
  cancelledAt: null,
  cancelReason: null,
  ...overrides,
})
const firstTerm = term({})
const terms = [
  firstTerm,
  term({
    id: "t2",
    name: "Srpnový turnus",
    startsOn: "2027-08-02",
    endsOn: "2027-08-08",
    confirmedCount: 18,
    waitlistedCount: 1,
  }),
  term({ id: "t3", name: "Zrušený", cancelledAt: "2027-02-01T10:00:00.000Z", cancelReason: "x" }),
]

const sourceRooms = {
  eventId: event.id,
  eventName: event.name,
  organizationName: event.organizationName,
  termId: firstTerm.id,
  termName: firstTerm.name,
  startsOn: firstTerm.startsOn,
  endsOn: firstTerm.endsOn,
  roomMode: "GENDERED",
  roomsPublished: false,
  rooms: [
    { id: "r1", name: "A", capacity: 4, extraBeds: 2, beds: 6, gender: "FEMALE" },
    { id: "r2", name: "B", capacity: 6, extraBeds: 1, beds: 7, gender: "MALE" },
  ],
  capacity: { FEMALE: 6, MALE: 7, total: 13 },
}

const sentBodies: unknown[] = []

function renderTerms(
  list: unknown[] = terms,
  created: unknown = firstTerm,
  isPaymentDateFixed = false,
  rooms: () => Response = () => Response.json(sourceRooms),
  respond: (request: Request) => Response | undefined = () => undefined,
) {
  sentBodies.length = 0
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    if (request.method !== "GET") sentBodies.push(await request.clone().json())
    const override = respond(request)
    if (override) return override
    if (request.url.endsWith("/bulk-price") || request.url.endsWith("/series")) {
      return new Response(null, { status: 204 })
    }
    if (request.url.endsWith("/terms/t1/rooms")) return rooms()
    const isTerms = request.url.endsWith("/terms")
    const isTermWrite = request.method === "POST" || request.method === "PATCH"
    const body = isTermWrite ? created : isTerms ? list : { ...event, isPaymentDateFixed }
    return Promise.resolve(
      new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } }),
    )
  })
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => <EventTerms eventId="e1" />,
  })
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return fetchMock
}

const posts = (fetchMock: ReturnType<typeof renderTerms>) =>
  fetchMock.mock.calls.filter(([request]) => (request as Request).method === "POST")

function mockMobileLayout() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(width < 48rem)",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
}

afterEach(() => {
  vi.useRealTimers()
  onlineManager.setOnline(true)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("EventTerms", () => {
  it("keeps the full term details and active selection available in the mobile list", async () => {
    mockMobileLayout()
    const longName = "Letní týden s angličtinou pro mladší děti"
    renderTerms([term({ name: longName }), term({ id: "t2", capacity: 0 }), terms[2]])

    const list = await screen.findByRole("list", { name: "Terms" })
    const [active, second, cancelled] = within(list).getAllByRole("listitem")
    if (!active || !second || !cancelled) throw new Error("Expected three term rows")
    expect(within(active).getByText("12–18 Jul 2027")).toBeInTheDocument()
    expect(within(active).getByText(longName)).toBeInTheDocument()
    expect(within(active).getByText("Price:")).toBeInTheDocument()
    expect(within(active).getByText("CZK 6,900")).toBeInTheDocument()
    expect(within(active).getByRole("progressbar", { name: "Beds: 0 / 60" })).toBeInTheDocument()
    expect(within(active).getByText("Beds:")).toHaveClass("text-muted-foreground")
    expect(within(active).getByText("0 / 60")).toHaveClass("font-medium", "text-foreground")
    // No rooms yet: the label stays, the dash stands for the numbers.
    expect(within(second).getByText("Beds:")).toBeInTheDocument()
    expect(within(second).getByText("—")).toBeInTheDocument()
    expect(within(cancelled).getByText("Cancelled")).toBeInTheDocument()
    expect(within(cancelled).getByText("CZK 6,900")).toBeInTheDocument()
    expect(within(cancelled).queryByRole("progressbar")).not.toBeInTheDocument()
    expect(within(cancelled).getByRole("button", { name: "Actions for Zrušený" })).toBeDisabled()

    await userEvent.click(screen.getByRole("button", { name: "More actions" }))
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit terms" }))
    const selectAll = screen.getByRole("checkbox", { name: "Select all on this page" })
    const firstCheckbox = within(active).getByRole("checkbox")
    const secondCheckbox = within(second).getByRole("checkbox")
    expect(within(cancelled).getByRole("checkbox")).toBeDisabled()
    expect(screen.getByRole("button", { name: "Change price" })).toBeDisabled()

    await userEvent.click(firstCheckbox)
    expect(selectAll).toBePartiallyChecked()
    expect(firstCheckbox).toBeChecked()
    expect(secondCheckbox).not.toBeChecked()
    await userEvent.click(selectAll)
    expect(selectAll).toBeChecked()
    expect(secondCheckbox).toBeChecked()
    expect(screen.getByRole("status")).toHaveTextContent("Selected: 2")
    await userEvent.click(screen.getByRole("button", { name: "More actions" }))
    await userEvent.click(await screen.findByRole("menuitem", { name: "Done" }))
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument()
  })

  it("keeps the warning below the actions of an unnamed term in mobile selection mode", async () => {
    mockMobileLayout()
    renderTerms([term({ name: null, confirmedCount: 1000, capacity: 1000, teamCount: 1 })])
    await userEvent.click(await screen.findByRole("button", { name: "More actions" }))
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit terms" }))

    const row = within(screen.getByRole("listitem"))
    expect(row.getByRole("checkbox")).toBeVisible()
    expect(row.getByText("12–18 Jul 2027").parentElement).toHaveClass("min-h-control")
    expect(row.getByRole("button", { name: "Actions for 12–18 Jul 2027" })).toBeVisible()
    expect(row.getByRole("button", { name: "Over capacity: 1" })).toBeVisible()
  })

  it("shows period, price, occupancy and a disabled selection for cancelled terms", async () => {
    renderTerms()
    const table = await screen.findByRole("table", { name: "Terms" })
    const active = within(table).getByRole("row", { name: /Letní turnus 1/ })
    expect(within(active).getByText("12–18 Jul 2027")).toBeInTheDocument()
    expect(within(active).getByText("Letní turnus 1", { exact: true })).toBeInTheDocument()
    expect(within(active).getByText("Beds: 0 / 60")).toBeInTheDocument()
    expect(screen.getByRole("progressbar", { name: "Beds: 18 / 60" })).toBeInTheDocument()
    const cancelled = within(table).getByRole("row", { name: /Zrušený/ })
    expect(within(cancelled).getByText("Cancelled")).toBeInTheDocument()
    expect(within(table).queryByRole("checkbox")).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Edit terms" }))
    expect(within(cancelled).getByRole("checkbox")).toBeDisabled()
    await userEvent.click(screen.getByRole("button", { name: "Done" }))
    expect(within(table).queryByRole("checkbox")).not.toBeInTheDocument()
  })

  it("changes the price of selected active terms and clears selection after save", async () => {
    renderTerms()
    const table = await screen.findByRole("table", { name: "Terms" })
    await userEvent.click(screen.getByRole("button", { name: "Edit terms" }))
    await userEvent.click(within(table).getByRole("checkbox", { name: "Select all on this page" }))
    expect(screen.getByText("Selected: 2")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Change price" }))
    const dialog = screen.getByRole("dialog", { name: "Change price" })
    await userEvent.type(within(dialog).getByLabelText("Price", { exact: true }), "5500")
    await userEvent.click(within(dialog).getByRole("button", { name: "Change price" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Price changed · Terms: 2")
    for (const row of within(table).getAllByRole("row")) {
      expect(row).not.toHaveAttribute("data-state", "selected")
    }
    expect(sentBodies).toEqual([{ termIds: ["t1", "t2"], priceCzk: 5500 }])
    expect(within(table).queryByRole("checkbox")).not.toBeInTheDocument()
  })

  it("sends a bulk change without a connection instead of pausing with a locked dialog", async () => {
    renderTerms()
    const table = await screen.findByRole("table", { name: "Terms" })
    await userEvent.click(screen.getByRole("button", { name: "Edit terms" }))
    await userEvent.click(within(table).getByRole("checkbox", { name: "Select all on this page" }))
    await userEvent.click(screen.getByRole("button", { name: "Change price" }))
    const dialog = screen.getByRole("dialog", { name: "Change price" })
    await userEvent.type(within(dialog).getByLabelText("Price", { exact: true }), "5500")
    onlineManager.setOnline(false)
    await userEvent.click(within(dialog).getByRole("button", { name: "Change price" }))

    await waitFor(() => expect(sentBodies).toHaveLength(1))
  })

  it("rejects 101 terms, a price over the limit and shows no period without its end", async () => {
    const fetchMock = renderTerms()
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Add series" }))
    const dialog = within(screen.getByRole("dialog", { name: "Add series" }))
    const price = dialog.getByLabelText("Term price (CZK) *")
    await user.type(price, "1000001")
    await user.click(dialog.getByRole("button", { name: "Next" }))
    expect(dialog.getByText("The price can be at most CZK 1,000,000.")).toBeInTheDocument()

    await user.clear(price)
    await user.type(price, "5600")
    await user.click(dialog.getByRole("button", { name: /First term/ }))
    const calendar = within(await screen.findByRole("grid"))
    await user.click(calendar.getByText("10"))
    await user.keyboard("{Escape}")
    expect(dialog.getByRole("button", { name: /First term/ })).toHaveTextContent("Select a period")

    await user.click(dialog.getByRole("button", { name: /First term/ }))
    await user.click(within(await screen.findByRole("grid")).getByText("14"))
    const count = dialog.getByLabelText("Number of terms (weekly) *")
    await user.clear(count)
    await user.type(count, "101")
    await user.click(dialog.getByRole("button", { name: "Next" }))
    expect(dialog.getByText("Enter a number from 1 to 100.")).toBeInTheDocument()
    expect(dialog.getByText("Step 1 of 2 · Terms")).toBeInTheDocument()
    expect(posts(fetchMock)).toHaveLength(0)
  })

  it.each([false, true])(
    "reviews the weekly dates and preserves inputs before creating a series (fixed date: %s)",
    async (isPaymentDateFixed) => {
      vi.setSystemTime(new Date("2026-12-01T12:00:00Z"))
      const fetchMock = renderTerms(terms, firstTerm, isPaymentDateFixed)
      // The terms are the 10th–14th of the mocked month, so the latest due date is the 9th.
      const paymentDueOn = "2026-12-05"
      const user = userEvent.setup()
      await user.click(await screen.findByRole("button", { name: "Add series" }))
      const dialog = within(screen.getByRole("dialog", { name: "Add series" }))
      await user.click(dialog.getByRole("button", { name: "Next" }))
      expect(dialog.getByText("Step 1 of 2 · Terms")).toBeInTheDocument()
      expect(posts(fetchMock)).toHaveLength(0)

      await user.click(dialog.getByRole("button", { name: /First term/ }))
      const calendar = within(await screen.findByRole("grid"))
      await user.click(calendar.getByText("10"))
      await user.click(calendar.getByText("14"))
      await user.click(dialog.getByRole("button", { name: "Increase the term count" }))
      await user.type(dialog.getByLabelText("Term name"), "Summer")
      await user.type(dialog.getByLabelText("Term price (CZK) *"), "5600")
      if (isPaymentDateFixed) {
        fireEvent.change(dialog.getByLabelText("Payment due date *"), {
          target: { value: paymentDueOn },
        })
      }
      await user.click(dialog.getByRole("button", { name: "Next" }))

      expect(dialog.getByText("Step 2 of 2 · Review")).toBeInTheDocument()
      expect(dialog.getByText("Terms: 2 (weekly)")).toBeInTheDocument()
      expect(dialog.getAllByRole("listitem")).toHaveLength(2)
      expect(posts(fetchMock)).toHaveLength(0)

      await user.dblClick(dialog.getByRole("button", { name: "Back" }))
      expect(dialog.getByLabelText("Term name")).toHaveValue("Summer")
      expect(dialog.getByLabelText("Number of terms (weekly) *")).toHaveValue("2")
      await user.click(dialog.getByRole("button", { name: "Next" }))
      await user.click(dialog.getByRole("button", { name: "Create series" }))
      await waitFor(() => expect(posts(fetchMock)).toHaveLength(1))
      const month = format(new Date(), "yyyy-MM")
      expect(sentBodies).toEqual([
        {
          terms: [
            {
              name: "Summer",
              ...(isPaymentDateFixed && { paymentDueOn }),
              priceCzk: 5600,
              startsOn: `${month}-10`,
              endsOn: `${month}-14`,
            },
            {
              name: "Summer",
              ...(isPaymentDateFixed && { paymentDueOn }),
              priceCzk: 5600,
              startsOn: `${month}-17`,
              endsOn: `${month}-21`,
            },
          ],
        },
      ])
    },
  )

  it("uses the first upcoming term to validate the series due date", async () => {
    vi.setSystemTime(new Date("2026-12-12T12:00:00Z"))
    const fetchMock = renderTerms(terms, firstTerm, true)
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Add series" }))
    const dialog = within(screen.getByRole("dialog", { name: "Add series" }))
    await user.click(dialog.getByRole("button", { name: /First term/ }))
    const calendar = within(await screen.findByRole("grid"))
    await user.click(calendar.getByText("10"))
    await user.click(calendar.getByText("14"))
    expect(dialog.queryByLabelText("Payment due date *")).not.toBeInTheDocument()

    await user.click(dialog.getByRole("button", { name: "Increase the term count" }))
    await user.type(dialog.getByLabelText("Term price (CZK) *"), "5600")
    const dueDate = dialog.getByLabelText("Payment due date *")
    fireEvent.change(dueDate, { target: { value: "2026-12-17" } })
    await user.click(dialog.getByRole("button", { name: "Next" }))
    expect(
      dialog.getByText(
        "The due date must be 16 Dec 2026 at the latest, the day before the term starts.",
      ),
    ).toBeVisible()

    await user.click(dialog.getByRole("button", { name: "Choose a date in the calendar" }))
    expect(screen.getByText("Term 17–21 Dec 2026")).toBeVisible()
    expect(screen.getByText(/Payment is due by 16 Dec 2026/)).toBeVisible()
    const dueCalendar = within(screen.getByRole("grid"))
    expect(dueCalendar.getByText("17")).toBeDisabled()
    await user.click(dueCalendar.getByText("16"))
    await user.click(dialog.getByRole("button", { name: "Next" }))
    await user.click(dialog.getByRole("button", { name: "Create series" }))
    await waitFor(() => expect(posts(fetchMock)).toHaveLength(1))
    expect(sentBodies).toEqual([
      {
        terms: [
          { name: "", startsOn: "2026-12-10", endsOn: "2026-12-14", priceCzk: 5600 },
          {
            name: "",
            startsOn: "2026-12-17",
            endsOn: "2026-12-21",
            priceCzk: 5600,
            paymentDueOn: "2026-12-16",
          },
        ],
      },
    ])
  })

  const editFixedDateTerm = async () => {
    vi.setSystemTime(new Date("2027-07-01T12:00:00Z"))
    renderTerms([{ ...firstTerm, paymentDueOn: "2027-07-11" }], firstTerm, true)
    await userEvent.click(await screen.findByRole("button", { name: "Actions for Letní turnus 1" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "Edit" }))
    return within(screen.getByRole("dialog"))
  }

  it("renames a term with a fixed payment date without asking for a new due date", async () => {
    const dialog = await editFixedDateTerm()
    const name = dialog.getByRole("textbox", { name: "Term name" })
    expect(name).toHaveValue(firstTerm.name)
    await userEvent.clear(name)
    await userEvent.type(name, "Summer camp")
    await userEvent.click(dialog.getByRole("button", { name: "Save changes" }))
    await waitFor(() =>
      expect(sentBodies).toEqual([
        {
          name: "Summer camp",
          startsOn: firstTerm.startsOn,
          endsOn: firstTerm.endsOn,
          priceCzk: firstTerm.priceCzk,
        },
      ]),
    )
  })

  const moveStartBeforeDueDate = async () => {
    const dialog = await editFixedDateTerm()
    await userEvent.click(dialog.getByRole("button", { name: /Term dates/ }))
    const grid = within(await screen.findByRole("grid"))
    await userEvent.click(grid.getByText("10"))
    await userEvent.click(grid.getByText("16"))
    return dialog
  }

  it("discards changes when cancelling the first step of a fixed date edit", async () => {
    const dialog = await moveStartBeforeDueDate()
    expect(dialog.getByText("Step 1 of 2 · Term")).toBeVisible()
    await userEvent.click(dialog.getByRole("button", { name: "Cancel" }))
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(sentBodies).toEqual([])
  })

  it("keeps the edited term open when Back is double-clicked", async () => {
    const dialog = await moveStartBeforeDueDate()
    await userEvent.click(dialog.getByRole("button", { name: "Continue" }))
    await userEvent.dblClick(await dialog.findByRole("button", { name: "Back" }))
    expect(dialog.getByText("Step 1 of 2 · Term")).toBeVisible()
    expect(dialog.getByRole("button", { name: /Term dates/ })).toHaveTextContent("10–16 Jul 2027")
    expect(sentBodies).toEqual([])
  })

  it("requires a new due date and sends both dates in one edit", async () => {
    const dialog = await moveStartBeforeDueDate()
    await userEvent.click(dialog.getByRole("button", { name: "Continue" }))
    const save = await dialog.findByRole("button", { name: "Save changes" })
    expect(dialog.getByText("Step 2 of 2 · Payment due date")).toHaveFocus()
    expect(save).toBeDisabled()
    expect(sentBodies).toEqual([])
    expect(dialog.getByText("10")).toBeDisabled()
    await userEvent.click(dialog.getByRole("button", { name: "Back" }))
    expect(dialog.getByText("Step 1 of 2 · Term")).toHaveFocus()
    expect(dialog.getByRole("button", { name: /Term dates/ })).toHaveTextContent("10–16 Jul 2027")
    expect(sentBodies).toEqual([])
    await userEvent.click(dialog.getByRole("button", { name: "Continue" }))
    await userEvent.click(dialog.getByText("9"))
    await userEvent.click(save)
    await waitFor(() =>
      expect(sentBodies).toEqual([
        expect.objectContaining({ startsOn: "2027-07-10", paymentDueOn: "2027-07-09" }),
      ]),
    )
  })

  it("shows a price alert without highlighting the term after an individual edit", async () => {
    renderTerms(terms, { ...terms[0], priceCzk: 5500 })
    await userEvent.click(await screen.findByRole("button", { name: "Actions for Letní turnus 1" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "Edit" }))
    const dialog = within(screen.getByRole("dialog"))
    const price = dialog.getByLabelText("Term price (CZK) *")
    await userEvent.clear(price)
    await userEvent.type(price, "5500")
    await userEvent.click(dialog.getByRole("button", { name: "Save changes" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Price changed · Terms: 1")
    expect(screen.getByRole("row", { name: /Letní turnus 1/ })).not.toHaveAttribute("data-state")
  })

  it.each([false, true])(
    "shows the capacity and duplicates with includeExtraBeds=%s",
    async (shouldIncludeExtraBeds) => {
      renderTerms()
      await userEvent.click(
        await screen.findByRole("button", { name: "Actions for Letní turnus 1" }),
      )
      await userEvent.click(screen.getByRole("menuitem", { name: "Duplicate" }))
      const dialog = screen.getByRole("dialog", { name: "Duplicate term" })
      expect(within(dialog).getByRole("button", { name: /19–25 Jul 2027/ })).toBeInTheDocument()
      expect(within(dialog).getByLabelText("Term name")).toHaveValue("Letní turnus 1")
      const extraBeds = within(dialog).getByRole("checkbox", { name: "Duplicate extra beds too" })
      const summary = within(dialog).getByRole("status")
      expect(extraBeds).not.toBeChecked()
      expect(within(dialog).getByText("Room mode and rooms are duplicated")).toBeInTheDocument()
      expect(
        within(dialog).getByText(
          "Not duplicated: applications, program, transport, the first and last meal of the term and board posts",
        ),
      ).toBeInTheDocument()
      await waitFor(() => expect(summary).toHaveTextContent("By gender · Rooms: 2 · Beds: 10"))
      if (shouldIncludeExtraBeds) {
        await userEvent.click(extraBeds)
        expect(summary).toHaveTextContent("By gender · Rooms: 2 · Beds: 13 including extra beds")
        await userEvent.click(extraBeds)
        expect(summary).toHaveTextContent("By gender · Rooms: 2 · Beds: 10")
        await userEvent.click(extraBeds)
      }
      await userEvent.click(within(dialog).getByRole("button", { name: "Duplicate" }))

      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
      expect(sentBodies).toEqual([
        {
          name: "Letní turnus 1",
          startsOn: "2027-07-19",
          endsOn: "2027-07-25",
          priceCzk: 6900,
          includeExtraBeds: shouldIncludeExtraBeds,
        },
      ])
    },
  )

  const openDuplication = async () => {
    await userEvent.click(await screen.findByRole("button", { name: "Actions for Letní turnus 1" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "Duplicate" }))
    return within(screen.getByRole("dialog", { name: "Duplicate term" }))
  }

  it("says that the rooms to duplicate could not be loaded and tries again", async () => {
    let calls = 0
    renderTerms(terms, firstTerm, false, () =>
      calls++ ? Response.json(sourceRooms) : new Response(null, { status: 500 }),
    )
    const dialog = await openDuplication()

    await waitFor(() =>
      expect(dialog.getByRole("status")).toHaveTextContent("Could not load rooms"),
    )
    await userEvent.click(dialog.getByRole("button", { name: "Try again" }))

    await waitFor(() => expect(dialog.getByRole("status")).toHaveTextContent("Rooms: 2"))
  })

  it("names the shared room mode", async () => {
    renderTerms(terms, firstTerm, false, () =>
      Response.json({ ...sourceRooms, roomMode: "SHARED" }),
    )
    const dialog = await openDuplication()

    await waitFor(() =>
      expect(dialog.getByRole("status")).toHaveTextContent(
        "Without gender separation · Rooms: 2 · Beds: 10",
      ),
    )
  })

  it("requires and sends a payment due date when duplicating a term in fixed-date mode", async () => {
    vi.setSystemTime(new Date("2026-12-01T12:00:00Z"))
    renderTerms(terms, firstTerm, true)
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Actions for Letní turnus 1" }))
    await user.click(screen.getByRole("menuitem", { name: "Duplicate" }))
    const dialog = within(screen.getByRole("dialog", { name: "Duplicate term" }))
    const save = dialog.getByRole("button", { name: "Duplicate" })
    const dueDate = dialog.getByLabelText("Payment due date *")
    await user.click(save)
    expect(dueDate).toHaveAccessibleDescription("Enter the payment due date.")
    expect(sentBodies).toHaveLength(0)
    // The copy starts 19 Jul 2027: the due date is at the latest the day before.
    fireEvent.change(dueDate, { target: { value: "2027-07-19" } })
    await user.click(save)
    expect(
      await dialog.findByText(
        "The due date must be 18 Jul 2027 at the latest, the day before the term starts.",
      ),
    ).toBeVisible()
    expect(sentBodies).toHaveLength(0)
    await user.click(dialog.getByRole("button", { name: "Choose a date in the calendar" }))
    expect(screen.getByText("Term 19–25 Jul 2027")).toBeVisible()
    expect(screen.getByText(/Payment is due by 18 Jul 2027/)).toBeVisible()
    const dueCalendar = within(screen.getByRole("grid"))
    expect(dueCalendar.getByText("19")).toBeDisabled()
    await user.click(dueCalendar.getByText("18"))
    await user.click(save)
    await waitFor(() =>
      expect(sentBodies).toEqual([expect.objectContaining({ paymentDueOn: "2027-07-18" })]),
    )
  })

  it("marks a term with more confirmed than beds with a triangle and a red bar, and leaves a normal one alone", async () => {
    // The organizing team counts (D-372): 59 participants and 4 members on 60 beds.
    renderTerms([term({ id: "t1", confirmedCount: 59, teamCount: 4 }), terms[1]])

    const over = await screen.findByText("Beds: 63 / 60")
    expect(over).not.toHaveClass("text-destructive")
    expect(screen.getAllByRole("button", { name: /^Over capacity/ })).toHaveLength(1)
    expect(screen.getByRole("button", { name: "Over capacity: 3" })).toBeVisible()
    expect(screen.getByRole("progressbar", { name: "Beds: 63 / 60" })).toHaveClass(
      "[&_[data-slot=progress-indicator]]:bg-destructive",
    )
    expect(screen.getByRole("progressbar", { name: "Beds: 18 / 60" })).not.toHaveClass(
      "[&_[data-slot=progress-indicator]]:bg-destructive",
    )
  })

  it("reserves the same space for the triangle in full and over-capacity table rows", async () => {
    const full = { confirmedCount: 1000, capacity: 1000 }
    renderTerms([term(full), term({ ...full, id: "t2", teamCount: 1 })])

    const slot = (occupied: number) =>
      screen.getByText(`Beds: ${occupied} / 1000`).nextElementSibling
    const warning = await screen.findByRole("button", { name: "Over capacity: 1" })
    expect(slot(1000)).toBeEmptyDOMElement()
    expect(slot(1001)).toContainElement(warning)
    for (const count of [1000, 1001]) expect(slot(count)).toHaveClass("w-8", "shrink-0")
  })

  it("keeps the bar teal and without a triangle when a team bed fills the last one", async () => {
    renderTerms([term({ capacity: 1, confirmedCount: 0, teamCount: 1 })])

    const bar = await screen.findByRole("progressbar", { name: "Beds: 1 / 1" })
    expect(bar.className).not.toContain("linear-gradient")
    expect(bar).toHaveClass("text-primary")
    expect(screen.queryByRole("button", { name: /^Over capacity/ })).not.toBeInTheDocument()
  })

  it.each(["desktop", "mobile"])(
    "keeps the triangle on %s when the last room of confirmed participants is gone",
    async (layout) => {
      if (layout === "mobile") mockMobileLayout()
      renderTerms([
        term({ capacity: 0, confirmedCount: 2 }),
        term({ id: "t2", name: "Bez pokojů", capacity: 0 }),
      ])

      expect(await screen.findByRole("button", { name: "Over capacity: 2" })).toBeVisible()
      expect(screen.getAllByRole("button", { name: /^Over capacity/ })).toHaveLength(1)
      expect(screen.getAllByText("—")).toHaveLength(2)
    },
  )

  it("lists a term without a name by its dates only", async () => {
    renderTerms([term({ name: null }), terms[1]])

    expect(await screen.findByText("12–18 Jul 2027")).toBeInTheDocument()
    const row = screen.getByText("12–18 Jul 2027").closest("tr") as HTMLElement
    expect(within(row).getByText("CZK 6,900")).toBeInTheDocument()
    expect(within(row).queryByText(/null| · /)).not.toBeInTheDocument()
    expect(
      within(row).getByRole("button", { name: "Actions for 12–18 Jul 2027" }),
    ).toBeInTheDocument()
  })

  it("adds a term without a name and confirms it by its dates", async () => {
    const success = vi.spyOn(notify, "success")
    renderTerms(terms, term({ id: "t9", name: null }))
    await userEvent.click(await screen.findByRole("button", { name: "Add term" }))
    const dialog = await screen.findByRole("dialog")

    await userEvent.type(within(dialog).getByLabelText("Start date *"), "12/07/2027")
    await userEvent.type(within(dialog).getByLabelText("End date *"), "18/07/2027")
    await userEvent.type(within(dialog).getByLabelText("Term price (CZK) *"), "6900")
    await userEvent.click(within(dialog).getByRole("button", { name: "Add term" }))

    await waitFor(() => expect(success).toHaveBeenCalledWith("The term 12–18 Jul 2027 was added."))
    expect(sentBodies[0]).toEqual({
      name: "",
      startsOn: "2027-07-12",
      endsOn: "2027-07-18",
      priceCzk: 6900,
    })
  })

  it("takes no payment due date for a term that has already begun", async () => {
    vi.setSystemTime(new Date("2026-12-20T12:00:00Z"))
    const fetchMock = renderTerms(terms, firstTerm, true)
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Add term" }))
    const dialog = within(screen.getByRole("dialog"))
    await user.click(dialog.getByRole("button", { name: /Term dates/ }))
    const calendar = within(await screen.findByRole("grid"))
    await user.click(calendar.getByText("10"))
    await user.click(calendar.getByText("14"))
    await user.type(dialog.getByLabelText("Term price (CZK) *"), "5600")
    expect(dialog.queryByLabelText("Payment due date *")).not.toBeInTheDocument()
    await user.click(dialog.getByRole("button", { name: "Add term" }))
    await waitFor(() => expect(posts(fetchMock)).toHaveLength(1))
    expect(sentBodies[0]).not.toHaveProperty("paymentDueOn")
  })

  it("requires and sends a payment due date when adding a term in fixed-date mode", async () => {
    vi.setSystemTime(new Date("2026-12-01T12:00:00Z"))
    const fetchMock = renderTerms(terms, firstTerm, true)
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Add term" }))
    const dialog = within(screen.getByRole("dialog"))
    await user.click(dialog.getByRole("button", { name: /Term dates/ }))
    const calendar = within(await screen.findByRole("grid"))
    await user.click(calendar.getByText("10"))
    await user.click(calendar.getByText("14"))
    await user.type(dialog.getByLabelText("Term price (CZK) *"), "5600")
    const dueDate = dialog.getByLabelText("Payment due date *")
    const save = dialog.getByRole("button", { name: "Add term" })

    await user.click(save)
    expect(dueDate).toHaveAccessibleDescription("Enter the payment due date.")
    fireEvent.change(dueDate, { target: { value: "2000-03-31" } })
    expect(await dialog.findByText("The date cannot be in the past.")).toBeVisible()
    expect(posts(fetchMock)).toHaveLength(0)

    // The term starts on the 10th: the day it starts is too late, the day before is the last one.
    fireEvent.change(dueDate, { target: { value: "2026-12-10" } })
    expect(
      await dialog.findByText(
        "The due date must be 9 Dec 2026 at the latest, the day before the term starts.",
      ),
    ).toBeVisible()
    expect(posts(fetchMock)).toHaveLength(0)
    fireEvent.change(dueDate, { target: { value: "2026-12-09" } })
    await user.click(save)
    await waitFor(() => expect(posts(fetchMock)).toHaveLength(1))
    expect(sentBodies).toEqual([expect.objectContaining({ paymentDueOn: "2026-12-09" })])
  })

  it("reflects typed dates in the range and submits the days picked in the calendar", async () => {
    renderTerms()
    await userEvent.click(await screen.findByRole("button", { name: "Add term" }))
    const dialog = within(await screen.findByRole("dialog"))
    const start = dialog.getByLabelText("Start date *")
    const end = dialog.getByLabelText("End date *")
    await userEvent.type(start, "12/07/2027")
    await userEvent.type(end, "18/07/2027")
    const calendar = within(dialog.getByRole("region", { name: "Term dates *" }))
    expect(calendar.getByText("12–18 Jul 2027")).toBeInTheDocument()
    const grid = within(calendar.getByRole("grid"))
    await userEvent.click(grid.getByText("19"))
    expect(start).toHaveValue("19/07/2027")
    expect(end).toHaveValue("")
    await userEvent.click(grid.getByText("25"))
    expect(end).toHaveValue("25/07/2027")
    expect(calendar.getByText("19–25 Jul 2027")).toBeInTheDocument()
    await userEvent.type(dialog.getByLabelText("Term price (CZK) *"), "5600")
    await userEvent.click(dialog.getByRole("button", { name: "Add term" }))
    await waitFor(() =>
      expect(sentBodies).toContainEqual({
        name: "",
        startsOn: "2027-07-19",
        endsOn: "2027-07-25",
        priceCzk: 5600,
      }),
    )
  })

  it("has the optional name first, then the dates and the price", async () => {
    window.innerWidth = 360
    renderTerms()
    await userEvent.click(await screen.findByRole("button", { name: "Add term" }))
    const dialog = await screen.findByRole("dialog")

    const dates = within(dialog).getByLabelText("Start date *")
    const name = within(dialog).getByLabelText("Term name")
    const price = within(dialog).getByLabelText("Term price (CZK) *")
    expect(name).toHaveAttribute("placeholder", "e.g. 1st turn, class 5, ages 8–10")
    expect(name).not.toBeRequired()
    expect(name.compareDocumentPosition(dates) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(dates.compareDocumentPosition(price) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it("shows a cancelled term without a name by its dates", async () => {
    renderTerms([
      terms[0],
      term({ id: "t3", name: null, cancelledAt: "2027-02-01T10:00:00.000Z", cancelReason: "x" }),
    ])

    const cancelled = (await screen.findByText("Cancelled")).closest("tr") as HTMLElement
    expect(within(cancelled).getByText("12–18 Jul 2027")).toBeInTheDocument()
  })

  it("shows the error and sends nothing when the end is before the start", async () => {
    const fetchMock = renderTerms()
    await userEvent.click(await screen.findByRole("button", { name: "Add term" }))
    const dialog = await screen.findByRole("dialog")

    await userEvent.type(within(dialog).getByLabelText("Term name"), "Letní turnus 3")
    await userEvent.type(within(dialog).getByLabelText("Start date *"), "09/08/2027")
    await userEvent.type(within(dialog).getByLabelText("End date *"), "08/08/2027")
    await userEvent.type(within(dialog).getByLabelText("Term price (CZK) *"), "7600")
    await userEvent.click(within(dialog).getByRole("button", { name: "Add term" }))

    expect(await within(dialog).findByText("The end must be after the start.")).toBeInTheDocument()
    expect(within(dialog).getByLabelText("End date *")).toHaveAttribute("aria-invalid", "true")
    expect(posts(fetchMock)).toHaveLength(0)
  })

  it("shows the error and sends nothing when the term is longer than one year (D-297)", async () => {
    const fetchMock = renderTerms()
    await userEvent.click(await screen.findByRole("button", { name: "Add term" }))
    const dialog = await screen.findByRole("dialog")

    await userEvent.type(within(dialog).getByLabelText("Start date *"), "01/07/2027")
    await userEvent.type(within(dialog).getByLabelText("End date *"), "02/07/2028")
    await userEvent.type(within(dialog).getByLabelText("Term price (CZK) *"), "7600")
    await userEvent.click(within(dialog).getByRole("button", { name: "Add term" }))

    expect(
      await within(dialog).findByText(
        "A term can last at most one year. Choose an earlier end date.",
      ),
    ).toBeInTheDocument()
    expect(within(dialog).getByLabelText("End date *")).toHaveAttribute("aria-invalid", "true")
    expect(posts(fetchMock)).toHaveLength(0)
  })

  it("keeps a date that is not a day in the field, asks for the format and sends nothing", async () => {
    const fetchMock = renderTerms()
    await userEvent.click(await screen.findByRole("button", { name: "Add term" }))
    const dialog = await screen.findByRole("dialog")

    await userEvent.type(within(dialog).getByLabelText("Term name"), "Letní turnus 3")
    await userEvent.type(within(dialog).getByLabelText("Start date *"), "31/02/2027")
    await userEvent.type(within(dialog).getByLabelText("End date *"), "15/08/2027")
    await userEvent.type(within(dialog).getByLabelText("Term price (CZK) *"), "7600")
    await userEvent.click(within(dialog).getByRole("button", { name: "Add term" }))

    expect(await within(dialog).findByText("Enter the date as DD/MM/YYYY.")).toBeInTheDocument()
    expect(within(dialog).getByLabelText("Start date *")).toHaveValue("31/02/2027")
    expect(within(dialog).getByLabelText("Start date *")).toHaveAttribute("aria-invalid", "true")
    expect(posts(fetchMock)).toHaveLength(0)
  })

  it("shows the missing-price error and sends nothing when the price is empty", async () => {
    const fetchMock = renderTerms()
    await userEvent.click(await screen.findByRole("button", { name: "Add term" }))
    const dialog = await screen.findByRole("dialog")

    await userEvent.type(within(dialog).getByLabelText("Term name"), "Letní turnus 3")
    await userEvent.type(within(dialog).getByLabelText("Start date *"), "09/08/2027")
    await userEvent.type(within(dialog).getByLabelText("End date *"), "15/08/2027")
    await userEvent.click(within(dialog).getByRole("button", { name: "Add term" }))

    expect(
      await within(dialog).findByText("Fill in the price per person in CZK."),
    ).toBeInTheDocument()
    expect(within(dialog).getByLabelText("Term price (CZK) *")).toHaveAttribute(
      "aria-invalid",
      "true",
    )
    expect(posts(fetchMock)).toHaveLength(0)
  })

  it("refuses a price over the limit and sends nothing", async () => {
    const fetchMock = renderTerms()
    await userEvent.click(await screen.findByRole("button", { name: "Add term" }))
    const dialog = await screen.findByRole("dialog")

    await userEvent.type(within(dialog).getByLabelText("Start date *"), "09/08/2027")
    await userEvent.type(within(dialog).getByLabelText("End date *"), "15/08/2027")
    await userEvent.type(within(dialog).getByLabelText("Term price (CZK) *"), "1000001")
    await userEvent.click(within(dialog).getByRole("button", { name: "Add term" }))

    expect(await within(dialog).findByText(/^The price can be at most /)).toBeInTheDocument()
    expect(posts(fetchMock)).toHaveLength(0)
  })

  it("adds a term and confirms it", async () => {
    const success = vi.spyOn(notify, "success")
    const fetchMock = renderTerms()
    await userEvent.click(await screen.findByRole("button", { name: "Add term" }))
    const dialog = await screen.findByRole("dialog")

    await userEvent.type(within(dialog).getByLabelText("Term name"), "Letní turnus 1")
    await userEvent.type(within(dialog).getByLabelText("Start date *"), "12/07/2027")
    await userEvent.type(within(dialog).getByLabelText("End date *"), "18/07/2027")
    await userEvent.type(within(dialog).getByLabelText("Term price (CZK) *"), "6900")
    await userEvent.click(within(dialog).getByRole("button", { name: "Add term" }))

    await waitFor(() => expect(success).toHaveBeenCalledWith("The term Letní turnus 1 was added."))
    expect(posts(fetchMock)).toHaveLength(1)
    expect(sentBodies[0]).toEqual({
      name: "Letní turnus 1",
      startsOn: "2027-07-12",
      endsOn: "2027-07-18",
      priceCzk: 6900,
    })
  })

  it("accepts a price of 0 for a free term", async () => {
    const success = vi.spyOn(notify, "success")
    renderTerms()
    await userEvent.click(await screen.findByRole("button", { name: "Add term" }))
    const dialog = await screen.findByRole("dialog")

    await userEvent.type(within(dialog).getByLabelText("Term name"), "Zdarma")
    await userEvent.type(within(dialog).getByLabelText("Start date *"), "12/07/2027")
    await userEvent.type(within(dialog).getByLabelText("End date *"), "18/07/2027")
    await userEvent.type(within(dialog).getByLabelText("Term price (CZK) *"), "0")
    await userEvent.click(within(dialog).getByRole("button", { name: "Add term" }))

    await waitFor(() => expect(success).toHaveBeenCalledWith("The term Letní turnus 1 was added."))
    expect(sentBodies[0]).toMatchObject({ priceCzk: 0 })
  })

  const openCancelDialog = async () => {
    const row = (await screen.findByText("Srpnový turnus", { exact: true })).closest(
      "tr",
    ) as HTMLElement
    await userEvent.click(within(row).getByRole("button", { name: "Actions for Srpnový turnus" }))
    await userEvent.click(await screen.findByRole("menuitem", { name: "Cancel term" }))
    return screen.findByRole("dialog")
  }

  it("warns the cancellation is irreversible and needs the agreement before it can be sent", async () => {
    renderTerms()
    const dialog = await openCancelDialog()

    expect(within(dialog).getByText("This cannot be undone")).toBeInTheDocument()
    expect(within(dialog).getByText("19 applications in this term")).toBeInTheDocument()
    expect(
      within(dialog).getByText("18 confirmed · 1 waitlisted · 0 to evaluate"),
    ).toBeInTheDocument()
    const confirm = within(dialog).getByRole("button", { name: "Cancel term" })
    expect(confirm).toBeDisabled()

    await userEvent.click(
      within(dialog).getByRole("checkbox", {
        name: "I agree to cancel the term and 19 applications in it.",
      }),
    )
    expect(confirm).toBeEnabled()
    // The reason is optional: the field carries no required mark.
    expect(within(dialog).queryByText("Fill in this field.")).not.toBeInTheDocument()
  })

  it("cancels without a reason", async () => {
    renderTerms(terms, {
      ...terms[1],
      cancelledAt: "2027-03-01T10:00:00.000Z",
      cancelledApplications: 19,
    })
    const dialog = await openCancelDialog()

    await userEvent.click(within(dialog).getByRole("checkbox"))
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel term" }))

    await screen.findByText("19 applications in this term were cancelled.")
    expect(sentBodies).toEqual([{}])
  })

  it("cancels after the agreement and shows how many applications it cancelled", async () => {
    renderTerms(terms, {
      ...terms[1],
      cancelledAt: "2027-03-01T10:00:00.000Z",
      cancelReason: "Areál",
      cancelledApplications: 19,
    })
    const dialog = await openCancelDialog()

    await userEvent.type(within(dialog).getByLabelText("Reason for cancelling"), "Areál")
    await userEvent.click(within(dialog).getByRole("checkbox"))
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel term" }))

    expect(sentBodies).toEqual([{ reason: "Areál" }])
    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent("Term cancelled")
    expect(alert).toHaveTextContent("19 applications in this term were cancelled.")
    expect(alert).not.toHaveTextContent("e-mail")
    expect(screen.getByRole("link", { name: "Go to term payments" })).toHaveAttribute(
      "href",
      expect.stringContaining("/payments"),
    )
  })

  it("says the result cannot be verified when no answer comes", async () => {
    const fetchMock = renderTerms()
    const dialog = await openCancelDialog()
    fetchMock.mockImplementation((input) =>
      (input as Request).method === "POST"
        ? Promise.reject(new TypeError("Failed to fetch"))
        : Promise.resolve(
            new Response(JSON.stringify(terms), {
              headers: { "Content-Type": "application/json" },
            }),
          ),
    )

    await userEvent.type(within(dialog).getByLabelText("Reason for cancelling"), "Areál")
    await userEvent.click(within(dialog).getByRole("checkbox"))
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel term" }))

    expect(
      await within(dialog).findByText("The result of the cancellation cannot be verified"),
    ).toBeInTheDocument()
    expect(within(dialog).getByText("Check the term status.")).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Check term status" })).toBeInTheDocument()
  })

  const answerWith = (fetchMock: ReturnType<typeof renderTerms>, post: () => Promise<Response>) =>
    fetchMock.mockImplementation((input) =>
      (input as Request).method === "POST"
        ? post()
        : Promise.resolve(
            new Response(JSON.stringify(terms), {
              headers: { "Content-Type": "application/json" },
            }),
          ),
    )

  const confirmCancellation = async (dialog: HTMLElement) => {
    await userEvent.click(within(dialog).getByRole("checkbox"))
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel term" }))
  }

  it("says the result cannot be verified after a server error", async () => {
    const fetchMock = renderTerms()
    const dialog = await openCancelDialog()
    answerWith(fetchMock, () => Promise.resolve(new Response("{}", { status: 500 })))

    await confirmCancellation(dialog)

    expect(
      await within(dialog).findByText("The result of the cancellation cannot be verified"),
    ).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Check term status" })).toBeInTheDocument()
  })

  it("keeps a client error as a plain failure", async () => {
    const fetchMock = renderTerms()
    const dialog = await openCancelDialog()
    answerWith(fetchMock, () =>
      Promise.resolve(
        new Response(JSON.stringify({ statusCode: 409, code: "TERM_CANCELLED", message: "x" }), {
          status: 409,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    )

    await confirmCancellation(dialog)

    await waitFor(() => expect(posts(fetchMock)).toHaveLength(1))
    await waitFor(() =>
      expect(within(dialog).getByRole("button", { name: "Cancel term" })).toBeEnabled(),
    )
    expect(
      within(dialog).queryByText("The result of the cancellation cannot be verified"),
    ).not.toBeInTheDocument()
    expect(within(dialog).queryByRole("button", { name: "Check term status" })).toBeNull()
  })
})

// Every way of adding or moving a term asks for the same second step (D-400).
describe("EventTerms with a scheduled launch", () => {
  const isEventRead = (request: Request) =>
    request.method === "GET" && request.url.endsWith("/events/e1")

  function renderScheduled(
    respond: (request: Request) => Response | undefined = () => undefined,
    scheduled: () => string | null = () => "2027-07-30T07:00:00.000Z",
  ) {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2027-06-01T12:00:00Z"))
    renderTerms(
      terms,
      firstTerm,
      false,
      undefined,
      (request) =>
        respond(request) ??
        (isEventRead(request)
          ? Response.json({
              ...event,
              terms: [],
              scheduledRegistrationAt: scheduled(),
              registrationLaunchedAt: null,
            })
          : undefined),
    )
    return userEvent.setup()
  }

  async function openTermAction(user: ReturnType<typeof userEvent.setup>, action: string) {
    await user.click(await screen.findByRole("button", { name: "Actions for Letní turnus 1" }))
    await user.click(screen.getByRole("menuitem", { name: action }))
  }

  async function chooseLaunchDay(user: ReturnType<typeof userEvent.setup>, day: string) {
    expect(await screen.findByText("Change the registration launch date")).toBeVisible()
    await user.click(within(screen.getByRole("grid")).getByText(day))
  }

  it("asks for a new launch time before duplicating a term", async () => {
    const user = renderScheduled()
    await openTermAction(user, "Duplicate")
    const dialog = within(screen.getByRole("dialog", { name: "Duplicate term" }))
    await user.click(await dialog.findByRole("button", { name: "Next" }))
    expect(sentBodies).toHaveLength(0)
    await chooseLaunchDay(user, "10")
    await user.click(dialog.getByRole("button", { name: "Duplicate" }))
    await waitFor(() =>
      expect(sentBodies).toEqual([
        expect.objectContaining({ startsOn: "2027-07-19", registrationAt: "2027-07-10T09:00" }),
      ]),
    )
  })

  it("asks for it after the review of a series", async () => {
    const user = renderScheduled()
    await user.click(await screen.findByRole("button", { name: "Add series" }))
    const dialog = within(screen.getByRole("dialog", { name: "Add series" }))
    await user.click(dialog.getByRole("button", { name: /First term/ }))
    const calendar = within(await screen.findByRole("grid"))
    await user.click(calendar.getByText("14"))
    await user.click(calendar.getByText("18"))
    await user.type(dialog.getByLabelText("Term price (CZK) *"), "5600")
    await user.click(dialog.getByRole("button", { name: "Next" }))
    await user.click(await dialog.findByRole("button", { name: "Next" }))
    await chooseLaunchDay(user, "10")
    await user.click(dialog.getByRole("button", { name: "Create series" }))
    await waitFor(() =>
      expect(sentBodies).toEqual([expect.objectContaining({ registrationAt: "2027-06-10T09:00" })]),
    )
  })

  it("asks for it when a term moves to an earlier day", async () => {
    const user = renderScheduled(undefined, () => "2027-07-10T07:00:00.000Z")
    await openTermAction(user, "Edit")
    const dialog = within(screen.getByRole("dialog", { name: "Edit term and price" }))
    const start = dialog.getByRole("textbox", { name: /start date/i })
    await user.clear(start)
    await user.type(start, "08/07/2027")
    await user.click(await dialog.findByRole("button", { name: "Continue" }))
    expect(screen.getByText(/The term now starts on 8 Jul 2027/, { exact: false })).toBeVisible()
    await chooseLaunchDay(user, "7")
    await user.click(dialog.getByRole("button", { name: "Save changes" }))
    await waitFor(() =>
      expect(sentBodies).toEqual([
        expect.objectContaining({ startsOn: "2027-07-08", registrationAt: "2027-07-07T09:00" }),
      ]),
    )
  })

  it("keeps the filled form open when the server goes down", async () => {
    let isDown = false
    const user = renderScheduled((request) => {
      if (request.method === "POST") isDown = true
      return isDown ? new Response("{}", { status: 503 }) : undefined
    })
    await user.click((await screen.findAllByRole("button", { name: "Add term" }))[0]!)
    const dialog = within(screen.getByRole("dialog", { name: "Add term" }))
    await user.type(dialog.getByRole("textbox", { name: /start date/i }), "02/08/2027")
    await user.type(dialog.getByRole("textbox", { name: /end date/i }), "08/08/2027")
    await user.type(dialog.getByRole("spinbutton", { name: /price/i }), "5200")
    await user.click(dialog.getByRole("button", { name: "Add term" }))
    expect(await dialog.findByRole("alert")).toBeVisible()
    expect(dialog.getByRole("spinbutton", { name: /price/i })).toHaveValue(5200)
  })

  it("still sends the chosen time when a background reload takes the step away", async () => {
    let isCancelled = false
    const user = renderScheduled(undefined, () => (isCancelled ? null : "2027-07-30T07:00:00.000Z"))
    await openTermAction(user, "Duplicate")
    const dialog = within(screen.getByRole("dialog", { name: "Duplicate term" }))
    await user.click(await dialog.findByRole("button", { name: "Next" }))
    await chooseLaunchDay(user, "10")
    isCancelled = true
    focusManager.setFocused(false)
    focusManager.setFocused(true)
    await waitFor(() =>
      expect(dialog.queryByText("Change the registration launch date")).not.toBeInTheDocument(),
    )
    await user.click(dialog.getByRole("button", { name: "Duplicate" }))
    await waitFor(() =>
      expect(sentBodies).toEqual([
        expect.objectContaining({
          registrationAt: "2027-07-10T09:00",
          previousRegistrationAt: "2027-07-30T07:00:00.000Z",
        }),
      ]),
    )
    focusManager.setFocused(undefined)
  })

  it("does not let anything more be written from a list that failed to reload", async () => {
    let isDown = false
    const user = renderScheduled((request) => {
      if (request.method === "PATCH") isDown = true
      else if (isDown && request.url.endsWith("/terms")) return new Response("{}", { status: 503 })
      return undefined
    })
    await user.click(await screen.findByRole("button", { name: "Edit terms" }))
    await user.click(screen.getByRole("checkbox", { name: "Select all on this page" }))
    await user.click(screen.getByRole("button", { name: "Change price" }))
    const dialog = within(screen.getByRole("dialog", { name: "Change price" }))
    await user.type(dialog.getByLabelText("Price", { exact: true }), "5500")
    await user.click(dialog.getByRole("button", { name: "Change price" }))
    expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible()
    expect(screen.queryByRole("button", { name: /Actions for/ })).not.toBeInTheDocument()
  })

  it("closes the open editor once access is taken away", async () => {
    let isDenied = false
    let isDown = false
    const user = renderScheduled(() => {
      if (isDown) return new Response("{}", { status: 503 })
      return isDenied
        ? Response.json({ statusCode: 403, code: "FORBIDDEN", message: "no" }, { status: 403 })
        : undefined
    })
    await openTermAction(user, "Edit")
    expect(screen.getByRole("dialog", { name: "Edit term and price" })).toBeVisible()
    isDenied = true
    focusManager.setFocused(false)
    focusManager.setFocused(true)
    expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(screen.queryByRole("table")).not.toBeInTheDocument()

    // An outage after the refusal brings nothing back.
    isDown = true
    await user.click(screen.getByRole("button", { name: "Try again" }))
    expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible()
    expect(screen.queryByRole("table")).not.toBeInTheDocument()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    isDown = isDenied = false
    await user.click(screen.getByRole("button", { name: "Try again" }))
    expect(await screen.findByRole("table")).toBeVisible()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    focusManager.setFocused(undefined)
  })

  it("goes back to the duplicate form, not to the launch step that a reload took away", async () => {
    let scheduled = "2027-07-30T07:00:00.000Z" as string | null
    const user = renderScheduled(undefined, () => scheduled)
    await openTermAction(user, "Duplicate")
    const dialog = within(screen.getByRole("dialog", { name: "Duplicate term" }))
    await user.click(await dialog.findByRole("button", { name: "Next" }))
    const reload = (next: string | null) => {
      scheduled = next
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    }
    reload(null)
    await waitFor(() =>
      expect(dialog.queryByText("Change the registration launch date")).not.toBeInTheDocument(),
    )
    reload("2027-07-30T07:00:00.000Z")
    expect(await dialog.findByRole("button", { name: "Next" })).toBeVisible()
    expect(dialog.queryByText("Change the registration launch date")).not.toBeInTheDocument()
    focusManager.setFocused(undefined)
  })

  it("returns from the launch step to a payment date that passed over midnight", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2027-06-01T21:59:00Z"))
    renderTerms(terms, firstTerm, true, undefined, (request) =>
      request.method === "GET" && request.url.endsWith("/events/e1")
        ? Response.json({
            ...event,
            isPaymentDateFixed: true,
            terms: [],
            scheduledRegistrationAt: "2027-07-30T07:00:00.000Z",
            registrationLaunchedAt: null,
          })
        : undefined,
    )
    const user = userEvent.setup()
    await openTermAction(user, "Duplicate")
    const dialog = within(screen.getByRole("dialog", { name: "Duplicate term" }))
    await user.type(dialog.getByLabelText("Payment due date *"), "01/06/2027")
    await user.click(await dialog.findByRole("button", { name: "Next" }))
    vi.setSystemTime(new Date("2027-06-01T22:01:00Z"))
    await chooseLaunchDay(user, "10")
    await user.click(dialog.getByRole("button", { name: "Duplicate" }))
    expect(dialog.getByLabelText("Payment due date *")).toHaveAttribute("aria-invalid", "true")

    // The term moves behind the schedule: the day picked before must not go with it.
    const replace = async (field: HTMLElement, value: string) => {
      await user.clear(field)
      await user.type(field, value)
    }
    await user.click(dialog.getByRole("button", { name: /19–25 Jul/ }))
    await user.click(screen.getByRole("button", { name: "Next month" }))
    const moved = within(screen.getByRole("grid"))
    await user.click(moved.getByText("2"))
    await user.click(moved.getByText("8"))
    await replace(dialog.getByLabelText("Payment due date *"), "03/06/2027")
    await user.click(dialog.getByRole("button", { name: "Duplicate" }))
    await waitFor(() => expect(sentBodies).toHaveLength(1))
    expect(sentBodies[0]).not.toHaveProperty("registrationAt")
    expect(sentBodies[0]).not.toHaveProperty("previousRegistrationAt")
  })

  it("offers the launch step when the launch was scheduled meanwhile", async () => {
    let isScheduled = false
    const user = renderScheduled(
      (request) => {
        if (request.method !== "POST") return undefined
        isScheduled = true
        return Response.json(
          { statusCode: 400, code: "REGISTRATION_AFTER_TERM_START", message: "late" },
          { status: 400 },
        )
      },
      () => (isScheduled ? "2027-07-30T07:00:00.000Z" : null),
    )
    await openTermAction(user, "Duplicate")
    const dialog = within(screen.getByRole("dialog", { name: "Duplicate term" }))
    await user.click(dialog.getByRole("button", { name: "Duplicate" }))
    await user.click(await dialog.findByRole("button", { name: "Next" }))
    expect(await dialog.findByText("Change the registration launch date")).toBeVisible()
  })

  it("keeps the chosen time and replaced schedule over a reload, then asks again", async () => {
    let scheduled = "2027-07-30T07:00:00.000Z"
    let isRefused = false
    const user = renderScheduled(
      (request) => {
        if (request.method !== "POST" || isRefused) return undefined
        isRefused = true
        return Response.json(
          { statusCode: 409, code: "REGISTRATION_SCHEDULE_CHANGED", message: "changed" },
          { status: 409 },
        )
      },
      () => scheduled,
    )
    await openTermAction(user, "Duplicate")
    const dialog = within(screen.getByRole("dialog", { name: "Duplicate term" }))
    await user.click(await dialog.findByRole("button", { name: "Next" }))
    await chooseLaunchDay(user, "10")
    scheduled = "2027-07-25T14:00:00.000Z"
    focusManager.setFocused(false)
    focusManager.setFocused(true)
    expect(await dialog.findByText(/25 Jul 2027/, { exact: false })).toBeVisible()
    expect(dialog.getByLabelText(/Launch time/)).toHaveValue("09:00")
    await user.click(dialog.getByRole("button", { name: "Duplicate" }))
    // Refused: still on the step, now with the other schedule and nothing chosen.
    expect(await dialog.findByText(/has changed in the meantime/)).toBeVisible()
    await waitFor(() => expect(dialog.getByLabelText(/Launch time/)).toHaveValue("16:00"))
    expect(dialog.getByRole("button", { name: "Duplicate" })).toBeDisabled()
    await chooseLaunchDay(user, "10")
    await user.click(dialog.getByRole("button", { name: "Duplicate" }))
    await waitFor(() => expect(sentBodies).toHaveLength(2))
    expect(sentBodies).toEqual([
      expect.objectContaining({
        registrationAt: "2027-07-10T09:00",
        previousRegistrationAt: "2027-07-30T07:00:00.000Z",
      }),
      expect.objectContaining({
        registrationAt: "2027-07-10T16:00",
        previousRegistrationAt: "2027-07-25T14:00:00.000Z",
      }),
    ])
    focusManager.setFocused(undefined)
  })

  it("shows the server time error of a duplicate once, at the time field", async () => {
    const message = "Enter a time in the future."
    const user = renderScheduled((request) =>
      request.method === "POST"
        ? Response.json(
            { statusCode: 400, code: "REGISTRATION_TIME_IN_PAST", message: "past" },
            { status: 400 },
          )
        : undefined,
    )
    await openTermAction(user, "Duplicate")
    const dialog = within(screen.getByRole("dialog", { name: "Duplicate term" }))
    await user.click(await dialog.findByRole("button", { name: "Next" }))
    await chooseLaunchDay(user, "10")
    await user.click(dialog.getByRole("button", { name: "Duplicate" }))
    const time = dialog.getByLabelText(/Launch time/)
    await waitFor(() => expect(time).toHaveAttribute("aria-invalid", "true"))
    expect(time).toHaveAccessibleDescription(new RegExp(message))
    expect(dialog.getAllByText(message)).toHaveLength(1)
  })

  it("drops the time error of a duplicate once a reload takes the step away", async () => {
    const message = "Enter a time in the future."
    let scheduled = "2027-07-30T07:00:00.000Z" as string | null
    const user = renderScheduled(
      (request) =>
        request.method === "POST"
          ? Response.json(
              { statusCode: 400, code: "REGISTRATION_TIME_IN_PAST", message: "past" },
              { status: 400 },
            )
          : undefined,
      () => scheduled,
    )
    await openTermAction(user, "Duplicate")
    const dialog = within(screen.getByRole("dialog", { name: "Duplicate term" }))
    await user.click(await dialog.findByRole("button", { name: "Next" }))
    await chooseLaunchDay(user, "10")
    await user.click(dialog.getByRole("button", { name: "Duplicate" }))
    expect(await dialog.findByText(message)).toBeVisible()
    scheduled = null
    focusManager.setFocused(false)
    focusManager.setFocused(true)
    await waitFor(() =>
      expect(dialog.queryByText("Change the registration launch date")).not.toBeInTheDocument(),
    )
    expect(dialog.queryByText(message)).not.toBeInTheDocument()
    focusManager.setFocused(undefined)
  })

  it("does not send yesterday's payment date picked before midnight", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2027-06-01T21:59:00Z"))
    renderTerms(terms, firstTerm, true, undefined, (request) =>
      request.method === "GET" && request.url.endsWith("/events/e1")
        ? Response.json({
            ...event,
            isPaymentDateFixed: true,
            terms: [],
            scheduledRegistrationAt: "2027-07-30T07:00:00.000Z",
            registrationLaunchedAt: null,
          })
        : undefined,
    )
    const user = userEvent.setup()
    await openTermAction(user, "Duplicate")
    const dialog = within(screen.getByRole("dialog", { name: "Duplicate term" }))
    await user.type(dialog.getByLabelText("Payment due date *"), "01/06/2027")
    await user.click(await dialog.findByRole("button", { name: "Next" }))
    await chooseLaunchDay(user, "10")
    vi.setSystemTime(new Date("2027-06-01T22:01:00Z"))
    // Nothing else happens; the day is noticed on its own.
    await act(() => new Promise((resolve) => setTimeout(resolve, 1100)))
    await user.click(dialog.getByRole("button", { name: "Duplicate" }))
    expect(dialog.getByLabelText("Payment due date *")).toHaveAttribute("aria-invalid", "true")
    expect(sentBodies).toHaveLength(0)
  })

  it("returns to the form when the schedule was cancelled meanwhile", async () => {
    let isCancelled = false
    const user = renderScheduled(
      (request) => {
        if (request.method !== "POST" || isCancelled) return undefined
        isCancelled = true
        return Response.json(
          { statusCode: 409, code: "REGISTRATION_SCHEDULE_CHANGED", message: "changed" },
          { status: 409 },
        )
      },
      () => (isCancelled ? null : "2027-07-30T07:00:00.000Z"),
    )
    await openTermAction(user, "Duplicate")
    const dialog = within(screen.getByRole("dialog", { name: "Duplicate term" }))
    await user.click(await dialog.findByRole("button", { name: "Next" }))
    await chooseLaunchDay(user, "10")
    await user.click(dialog.getByRole("button", { name: "Duplicate" }))
    expect(await dialog.findByText(/has changed in the meantime/)).toBeVisible()
    await waitFor(() =>
      expect(dialog.queryByText("Change the registration launch date")).not.toBeInTheDocument(),
    )
    await user.click(dialog.getByRole("button", { name: "Duplicate" }))
    await waitFor(() => expect(sentBodies).toHaveLength(2))
    expect(sentBodies[1]).not.toHaveProperty("registrationAt")
  })
})
