import { QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  useRouterState,
} from "@tanstack/react-router"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { HTTPError } from "ky"
import { afterEach, beforeEach, expect, it, vi } from "vitest"

import { ROUTES } from "@/app/routes"
import { queryClient } from "@/config/react-query"
import { Route } from "@/routes/organizer/_app/events/$eventId/applications_.$applicationId_.payment-history"

import type { Payment, PaymentApplication } from "@/features/event-overview/api/payments"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: { get, post: vi.fn(() => ({ json: () => new Promise(() => undefined) })) },
}))

const payment = (index: number): Payment => ({
  id: `p${index}`,
  amountCzk: index * 100,
  recordedByName: "Jana Svobodová",
  createdAt: new Date(Date.UTC(2027, 0, index)).toISOString(),
  cancelledAt: null,
  correctsReceiptId: null,
  isSummary: false,
  rows: [{ termId: "t1", amountCzk: index * 100 }],
})
const application = (payments: Payment[]): PaymentApplication => ({
  id: "a1",
  eventId: "e1",
  eventName: "Camp",
  firstName: "Eva",
  lastName: "Nováková",
  individualAccommodation: false,
  accommodationRequest: null,
  code: "2027001",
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
      termId: "t1",
      termNumber: 1,
      name: "First term",
      variableSymbol: "1001",
      status: "CONFIRMED",
      priceCzk: 1000,
      startsOn: "2027-07-12",
      endsOn: "2027-07-18",
      dueCzk: 1000,
      paidCzk: 0,
      owedCzk: 1000,
      refundableCzk: 0,
      retainedCzk: 0,
      retainedOn: null,
      paymentStatus: "UNPAID",
      paymentDueAt: null,
      paymentReminderSentAt: null,
      paymentReminderDeliveredAt: null,
      paymentReminderSentByName: null,
    },
  ],
  payments,
})
const numbered = (count: number) => Array.from({ length: count }, (_, index) => payment(index + 1))
const serve = (payments: Payment[]) =>
  get.mockReturnValue({ json: () => Promise.resolve(application(payments)) })
const fail = (error: Error) => get.mockReturnValue({ json: () => Promise.reject(error) })
const reload = () =>
  act(() => queryClient.refetchQueries({ queryKey: overviewKeys.applicationOwner("a1") }))

function open(eventId = "e1") {
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: ROUTES.organizer.applicationPaymentHistory,
    component: Route.options.component,
  })
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({
      initialEntries: [`/organizer/events/${eventId}/applications/a1/payment-history`],
    }),
  })
  vi.spyOn(Route, "useParams").mockImplementation(() => ({
    eventId: useRouterState({ select: (state) => state.location.pathname.split("/")[3]! }),
    applicationId: "a1",
  }))
  vi.spyOn(Route, "useSearch").mockReturnValue({ from: "payments" })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}
const rows = () =>
  within(screen.getByRole("list", { name: "Payment history" })).getAllByRole("listitem")

beforeEach(() => get.mockReset())
afterEach(() => {
  queryClient.clear()
  vi.restoreAllMocks()
})

it("pages the payments by twenty, oldest first, with the way back to the application", async () => {
  const scroll = vi.fn()
  Element.prototype.scrollIntoView = scroll
  serve(numbered(23))
  open()

  await screen.findByRole("list", { name: "Payment history" })
  expect(screen.getByText(/Eva Nováková · .*2027001/)).toBeVisible()
  expect(screen.getByRole("link", { name: /Back/ })).toHaveAttribute(
    "href",
    "/organizer/events/e1/applications/a1?from=payments",
  )
  const columns = screen.getAllByRole("columnheader").map((cell) => cell.textContent)
  expect(columns).toEqual(["When", "What", "Term", "Who", "Actions"])
  expect(rows()).toHaveLength(20)
  expect(rows()[0]).toHaveTextContent(/Payment · CZK\s100.*First term.*Jana Svobodová/)

  await userEvent.setup().click(screen.getByRole("button", { name: "Page 2" }))

  expect(rows()).toHaveLength(3)
  expect(rows()[2]).toHaveTextContent(/CZK\s2,300/)
  expect(screen.getByText("21–23 / 23")).toBeVisible()
  expect(scroll).toHaveBeenCalledTimes(1)
})

it("says that no payment was recorded yet", async () => {
  serve([])
  open()

  expect(await screen.findByText("No payment recorded yet.")).toBeVisible()
  expect(screen.queryByRole("list", { name: "Payment history" })).not.toBeInTheDocument()
})

it("moves to the event the application belongs to", async () => {
  serve(numbered(1))
  const router = open("e2")

  await waitFor(() =>
    expect(router.state.location.pathname).toBe(
      "/organizer/events/e1/applications/a1/payment-history",
    ),
  )
  expect(await screen.findByRole("list", { name: "Payment history" })).toBeVisible()
})

it("keeps a draft correction when reading the payments again fails", async () => {
  serve(numbered(1))
  open()
  const user = userEvent.setup()
  const list = await screen.findByRole("list", { name: "Payment history" })
  await user.click(within(list).getByRole("button", { name: /^More actions/ }))
  await user.click(await screen.findByRole("menuitem", { name: "Edit" }))
  const amount = screen.getByRole("textbox", { name: "New amount *" })
  await user.clear(amount)
  await user.type(amount, "60")

  fail(new Error("offline"))
  await reload()

  expect(screen.getByRole("textbox", { name: "New amount *" })).toHaveValue("60")
})

it("hides the payments once reading them is refused", async () => {
  serve(numbered(1))
  open()
  await screen.findByRole("list", { name: "Payment history" })

  const response = new Response(null, { status: 403 })
  fail(new HTTPError(response, new Request("http://x"), {} as never))
  await reload()

  expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible()
  expect(screen.queryByRole("list", { name: "Payment history" })).not.toBeInTheDocument()
  expect(screen.queryByText(/Eva Nováková/)).not.toBeInTheDocument()
})
