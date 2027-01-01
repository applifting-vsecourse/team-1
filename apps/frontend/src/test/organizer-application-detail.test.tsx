import { focusManager, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"

import { ROUTES } from "@/app/routes"
import { queryClient } from "@/config/react-query"
import type { ApplicationOrigin } from "@/lib/application-detail-link"
import { eventOverviewKeys } from "@/lib/queryKeys"
import { Route } from "@/routes/organizer/_app/events/$eventId/applications_.$applicationId"
import { Route as AccessPageRoute } from "@/routes/organizer/_app/events/$eventId/applications_.$applicationId_.health-access"

import type { PaymentApplication } from "@/features/event-overview/api/payments"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import {
  organizerMealsQueryOptions,
  type OrganizerMeals,
  type OrganizerMealState,
} from "@/features/meals/api/meals"

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: { get },
}))

const eventId = "e1"
const applicationId = "a1"
const participant = { firstName: "Eva", lastName: "Nováková", eventName: "Summer camp" }
const term: TermStatusDetail = {
  termId: "t1",
  roomName: null,
  name: "First term",
  startsOn: "2027-07-12",
  endsOn: "2027-07-18",
  status: "CONFIRMED",
  priceCzk: 1000,
  owedCzk: 1000,
  debtCzk: 1000,
  confirmationExceedsCapacity: false,
  confirmationNextOccupied: 1,
  capacity: 50,
  occupied: 1,
  confirmationCapacity: 50,
  confirmationOccupied: 1,
  confirmationDueCzk: 1000,
  waitlistPosition: null,
  allowedStatuses: [],
  history: [],
  substituteRecords: [],
}
const application: PaymentApplication = {
  ...participant,
  id: applicationId,
  eventId,
  individualAccommodation: false,
  accommodationRequest: null,
  code: "APP-001",
  birthDate: "2011-05-04",
  gender: "FEMALE",
  email: "eva@example.com",
  phone: null,
  pronouns: null,
  isEditable: true,
  nextReminderAttemptInMs: null,
  paymentReminderDisabledAt: null,
  paymentReminderDisabledByName: null,
  bankAccount: "123456789/0000",
  amountDueCzk: 1000,
  amountPaidCzk: 0,
  amountOwedCzk: 1000,
  payableCzk: 1000,
  refundableTermId: null,
  terms: [
    {
      termId: term.termId,
      termNumber: 1,
      name: term.name,
      variableSymbol: "1001",
      status: term.status,
      priceCzk: term.priceCzk,
      startsOn: term.startsOn,
      endsOn: term.endsOn,
      dueCzk: 1000,
      paidCzk: 0,
      owedCzk: 1000,
      refundableCzk: 0,
      retainedCzk: 0,
      retainedOn: null,
      paymentStatus: "UNPAID",
      paymentDueAt: "2027-06-26T12:00:00.000Z",
      paymentReminderSentAt: null,
      paymentReminderDeliveredAt: null,
      paymentReminderSentByName: null,
    },
  ],
  payments: [],
}
const meals: OrganizerMeals = {
  ...participant,
  applicationId,
  options: [],
  selectedOptionIds: [],
  allergies: null,
  specialRequest: null,
  noRestrictions: true,
  editable: true,
}

const mealState: OrganizerMealState = {
  applicationId,
  firstName: participant.firstName,
  lastName: participant.lastName,
  state: "none",
  editable: true,
}
const restrictionsPath = "organizer/events/e1/meals/applications/a1"

const paths = {
  payment: "organizer/applications/a1/payments",
  mealState: "organizer/events/e1/meals/applications/a1/state",
  terms: "organizer/applications/a1/terms",
  history: "organizer/applications/a1/history",
  transport: "organizer/applications/a1/transport",
  healthAccess: "organizer/applications/a1/health-access-log",
  documents: "organizer/applications/a1/documents",
}

function renderDetail(
  loadHistory: () => Promise<unknown>,
  from?: ApplicationOrigin,
  mealsOverride?: {
    state: OrganizerMealState
    restrictions: OrganizerMeals
    loadRestrictions?: () => Promise<OrganizerMeals>
  },
) {
  const dataByPath = new Map<string, unknown>([
    [paths.payment, application],
    [paths.mealState, mealsOverride?.state ?? mealState],
    [restrictionsPath, mealsOverride?.restrictions ?? meals],
    [paths.terms, [term]],
    [
      paths.transport,
      { participantName: "Eva Nováková", eventName: participant.eventName, terms: [] },
    ],
    [`${paths.terms}/change-options`, []],
    [paths.healthAccess, { total: 0, items: [] }],
    [paths.documents, []],
  ])
  get.mockImplementation((path: string) => ({
    json:
      path === paths.history
        ? loadHistory
        : path === restrictionsPath && mealsOverride?.loadRestrictions
          ? mealsOverride.loadRestrictions
          : () => Promise.resolve(dataByPath.get(path)),
  }))
  const root = createRootRoute()
  vi.spyOn(Route, "useParams").mockReturnValue({ eventId, applicationId })
  vi.spyOn(Route, "useSearch").mockReturnValue(from ? { from } : {})
  const detail = createRoute({
    getParentRoute: () => root,
    path: ROUTES.organizer.application,
    validateSearch: Route.options.validateSearch,
    component: Route.options.component,
  })
  const accessPage = createRoute({
    getParentRoute: () => root,
    path: ROUTES.organizer.applicationHealthAccess,
    component: AccessPageRoute.options.component,
  })
  vi.spyOn(AccessPageRoute, "useParams").mockReturnValue({ eventId, applicationId })
  vi.spyOn(AccessPageRoute, "useSearch").mockReturnValue({})
  const router = createRouter({
    routeTree: root.addChildren([detail, accessPage]),
    history: createMemoryHistory({ initialEntries: ["/organizer/events/e1/applications/a1"] }),
  })

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

async function forbidden() {
  const { HTTPError } = await import("@/lib/api-client")
  return Object.assign(new HTTPError(new Response(), new Request("http://x"), {} as never), {
    code: "FORBIDDEN",
  })
}

function requestCount(path: string) {
  return get.mock.calls.filter(([requestedPath]) => requestedPath === path).length
}

function expectOtherSections() {
  expect(screen.getByRole("heading", { name: "Eva Nováková" })).toBeVisible()
  expect(screen.getByRole("button", { name: "Edit meals for Eva Nováková" })).toBeVisible()
  expect(screen.getByRole("heading", { name: "Terms" })).toBeVisible()
}

beforeEach(() => {
  get.mockReset()
})
afterEach(() => {
  queryClient.clear()
  vi.restoreAllMocks()
})

it("shows one loading state and requests each section once on the first visit", async () => {
  const history = Promise.withResolvers<unknown>()
  renderDetail(() => history.promise)

  expect(await screen.findByText("Loading…")).toBeVisible()
  expect(screen.getAllByRole("status")).toHaveLength(1)
  expect(screen.queryByRole("heading", { name: "Eva Nováková" })).not.toBeInTheDocument()

  act(() => history.resolve([]))

  expect(await screen.findByRole("button", { name: /History of changes/ })).toBeVisible()
  expectOtherSections()
  expect(screen.getByText(/Due date: 26 Jun 2027/)).toBeVisible()
  // The access records have their own page: here only the link with their number.
  expect(
    await screen.findByRole("link", { name: /Access to health data.*Entries: 0/ }),
  ).toHaveAttribute("href", "/organizer/events/e1/applications/a1/health-access")
  for (const path of Object.values(paths)) {
    expect(requestCount(path)).toBe(1)
  }
})

it("reads the meal restrictions only when the row is opened, and then reloads the access log", async () => {
  renderDetail(() => Promise.resolve([]), undefined, {
    state: { ...mealState, state: "restricted" },
    restrictions: { ...meals, noRestrictions: false, allergies: "Peanuts" },
  })

  const row = await screen.findByRole("button", { name: /Meals/ })
  await waitFor(() => expect(requestCount(paths.healthAccess)).toBe(1))
  expect(requestCount(restrictionsPath)).toBe(0)
  expect(screen.queryByText(/Peanuts/)).not.toBeInTheDocument()

  await userEvent.setup().click(row)

  const allergies = await screen.findByText(/Peanuts/)
  expect(allergies).toBeVisible()
  expect(allergies.closest('[class~="print:hidden"]')).not.toBeNull()
  expect(requestCount(restrictionsPath)).toBe(1)
  await waitFor(() => expect(requestCount(paths.healthAccess)).toBe(2))
})

it("waits for the row's audited read even if the meal restrictions are cached", async () => {
  const reading = Promise.withResolvers<OrganizerMeals>()
  queryClient.setQueryData(organizerMealsQueryOptions(eventId, applicationId).queryKey, {
    ...meals,
    noRestrictions: false,
    allergies: "Old restriction",
  })
  renderDetail(() => Promise.resolve([]), undefined, {
    state: { ...mealState, state: "restricted" },
    restrictions: meals,
    loadRestrictions: () => reading.promise,
  })
  await userEvent.setup().click(await screen.findByRole("button", { name: /Meals/ }))
  await waitFor(() => expect(requestCount(restrictionsPath)).toBe(1))
  expect(screen.queryByText("Old restriction")).not.toBeInTheDocument()
  act(() => reading.resolve({ ...meals, noRestrictions: false, allergies: "Peanuts" }))
  expect(await screen.findByText(/Peanuts/)).toBeVisible()
})

it("refreshes the audit trail when focus returns with the meals row closed", async () => {
  renderDetail(() => Promise.resolve([]))
  await screen.findByRole("link", { name: /Access to health data/ })
  await waitFor(() => expect(requestCount(paths.healthAccess)).toBe(1))
  try {
    act(() => focusManager.setFocused(false))
    act(() => focusManager.setFocused(true))
    await waitFor(() => expect(requestCount(paths.healthAccess)).toBe(2))
    expect(requestCount(restrictionsPath)).toBe(0)
  } finally {
    act(() => focusManager.setFocused(undefined))
  }
})

it("drops the count of the access records once the access is refused", async () => {
  renderDetail(() => Promise.resolve([]))
  expect(await screen.findByRole("link", { name: /Entries: 0/ })).toBeVisible()

  get.mockImplementation(() => ({ json: () => Promise.reject(new Error("403")) }))
  try {
    act(() => focusManager.setFocused(false))
    act(() => focusManager.setFocused(true))
    await waitFor(
      () => expect(screen.queryByRole("link", { name: /Entries:/ })).not.toBeInTheDocument(),
      { timeout: 5000 },
    )
    expect(screen.getByRole("link", { name: /Access to health data/ })).toBeVisible()
  } finally {
    act(() => focusManager.setFocused(undefined))
  }
})

function expectNoApplication() {
  expect(screen.queryByText("eva@example.com")).not.toBeInTheDocument()
  expect(screen.queryByText(/Eva Nováková/)).not.toBeInTheDocument()
  expect(screen.queryByText(/2011/)).not.toBeInTheDocument()
}

it("shows nothing of the cached application once reading it is refused, also after a failed retry", async () => {
  renderDetail(() => Promise.resolve([]))
  expect(await screen.findByText("eva@example.com")).toBeVisible()

  const refusal = await forbidden()
  get.mockImplementation(() => ({ json: () => Promise.reject(refusal) }))
  await act(() => queryClient.refetchQueries({ queryKey: overviewKeys.paymentsOf(applicationId) }))

  expect(await screen.findByText("Couldn't load the application")).toBeVisible()
  expectNoApplication()

  get.mockImplementation(() => ({ json: () => Promise.reject(new Error("500")) }))
  await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }))

  expect(await screen.findByText("Couldn't load the application")).toBeVisible()
  expectNoApplication()
})

it("reads the application again after the access records were refused", async () => {
  const router = renderDetail(() => Promise.resolve([]))
  expect(await screen.findByText("eva@example.com")).toBeVisible()
  const answer = get.getMockImplementation() as (path: string) => unknown
  const held = Promise.withResolvers<unknown>()
  const refusal = await forbidden()

  await userEvent.setup().click(screen.getByRole("link", { name: /Access to health data/ }))
  await screen.findByRole("heading", { name: "Access to health data" })
  get.mockImplementation((path: string) =>
    path === paths.healthAccess ? { json: () => Promise.reject(refusal) } : answer(path),
  )
  await act(() => queryClient.refetchQueries({ queryKey: eventOverviewKeys.all() }))
  get.mockImplementation((path: string) =>
    path === paths.payment ? { json: () => held.promise } : answer(path),
  )
  await userEvent.setup().click(await screen.findByRole("link", { name: /Back/ }))

  await waitFor(() => expect(router.state.location.pathname).toMatch(/a1$/))
  expect(await screen.findByRole("status")).toBeInTheDocument()
  expectNoApplication()

  act(() => held.reject(new TypeError("Failed to fetch")))
  expect(await screen.findByText("Couldn't load the application")).toBeVisible()
  expectNoApplication()
})

it.each([false, true])(
  "reads the restrictions on every editor opening (row open: %s)",
  async (isOpen) => {
    renderDetail(() => Promise.resolve([]), undefined, {
      state: { ...mealState, state: "restricted" },
      restrictions: { ...meals, noRestrictions: false, allergies: "Peanuts" },
    })
    const user = userEvent.setup()
    const edit = await screen.findByRole("button", { name: "Edit meals for Eva Nováková" })
    if (isOpen) {
      await user.click(screen.getByRole("button", { name: /Meals/ }))
      await screen.findByText(/Peanuts/)
    }

    await user.click(edit)
    await screen.findByRole("dialog")
    await user.click(screen.getByRole("button", { name: "Cancel" }))
    await user.click(edit)
    await screen.findByRole("dialog")

    await waitFor(() => expect(requestCount(restrictionsPath)).toBe(isOpen ? 3 : 2))
  },
)

it("keeps the other sections usable when history fails and retries only on request", async () => {
  const retry = Promise.withResolvers<unknown>()
  const loadHistory = vi
    .fn<() => Promise<unknown>>()
    .mockRejectedValueOnce(new Error("History unavailable"))
    .mockImplementationOnce(() => retry.promise)
    .mockResolvedValue([])

  renderDetail(loadHistory)

  expect(await screen.findByText("History unavailable")).toBeVisible()
  expectOtherSections()
  expect(loadHistory).toHaveBeenCalledTimes(1)

  const user = userEvent.setup()
  await user.click(screen.getByRole("button", { name: "Try again" }))
  expect(await screen.findByText("Loading…")).toBeVisible()
  expectOtherSections()

  act(() => retry.reject(new Error("History still unavailable")))

  expect(await screen.findByText("History still unavailable")).toBeVisible()
  expectOtherSections()
  expect(loadHistory).toHaveBeenCalledTimes(2)

  await user.click(screen.getByRole("button", { name: "Try again" }))

  expect(await screen.findByRole("button", { name: /History of changes/ })).toBeVisible()
  expectOtherSections()
  expect(loadHistory).toHaveBeenCalledTimes(3)
  expect(requestCount(paths.payment)).toBe(1)
  expect(requestCount(paths.mealState)).toBe(1)
  expect(requestCount(paths.terms)).toBe(1)
})

it.each([
  { from: undefined, text: "Back to applications", path: "applications" },
  { from: "payments", text: "Back to payments", path: "payments" },
  { from: "overpayments", text: "Back to overpayments", path: "payments/overpayments" },
  { from: "import", text: "Back to unmatched payments", path: "payments/import" },
] as const)("returns to $path from the application header", async ({ from, text, path }) => {
  renderDetail(() => Promise.resolve([]), from)

  expect(await screen.findByRole("link", { name: text })).toHaveAttribute(
    "href",
    `/organizer/events/e1/${path}`,
  )
})
