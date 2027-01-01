import { QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  useRouterState,
} from "@tanstack/react-router"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, expect, it, vi } from "vitest"

import { ROUTES } from "@/app/routes"
import { queryClient } from "@/config/react-query"
import { Route } from "@/routes/organizer/_app/events/$eventId/applications_.$applicationId_.health-access"

import { overviewKeys } from "@/features/event-overview/api/queryKeys"

const { get, payment } = vi.hoisted(() => ({ get: vi.fn(), payment: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { get }, apiErrorCode: () => undefined }))
// The page reads only whose application it is; the full payment detail is not needed for that.
vi.mock("@/features/event-overview/api/payments", async () => {
  const { overviewKeys } = await import("@/features/event-overview/api/queryKeys")
  return {
    applicationOwnerQueryOptions: (id: string) => ({
      queryKey: overviewKeys.applicationOwner(id),
      queryFn: payment,
    }),
  }
})

const application = { eventId: "e1", firstName: "Eva", lastName: "Nováková", code: "2027001" }
const never = () => new Promise<never>(() => undefined)
const refused = () => Promise.reject(new Error("403"))

/** A page of `total` records, as the server answers. */
const records = (page: number, total: number) => () =>
  Promise.resolve({
    total,
    items: Array.from({ length: Math.min(20, total - (page - 1) * 20) }, (_, index) => ({
      id: `r${(page - 1) * 20 + index}`,
      kind: "VIEWED",
      subject: "HEALTH",
      term: null,
      at: "2026-12-11T08:41:00Z",
      author: "Jana Svobodová",
    })),
  })

function serve(answer: (page: number) => () => Promise<unknown>) {
  get.mockImplementation((_: string, { searchParams }: { searchParams: { page: number } }) => ({
    json: answer(searchParams.page),
  }))
}

function open(eventId = "e1") {
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: ROUTES.organizer.applicationHealthAccess,
    component: Route.options.component,
  })
  const detail = createRoute({
    getParentRoute: () => root,
    path: ROUTES.organizer.application,
    component: () => <p>detail</p>,
  })
  const router = createRouter({
    routeTree: root.addChildren([page, detail]),
    history: createMemoryHistory({
      initialEntries: [`/organizer/events/${eventId}/applications/a1/health-access`],
    }),
  })
  // A hook, as the real one: the page renders again once the address changes.
  vi.spyOn(Route, "useParams").mockImplementation(() => ({
    eventId: useRouterState({ select: (state) => state.location.pathname.split("/")[3]! }),
    applicationId: "a1",
  }))
  vi.spyOn(Route, "useSearch").mockReturnValue({})
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

const click = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }))
const name = () => screen.queryByText(/Eva Nováková/)

beforeEach(() => {
  get.mockReset()
  payment.mockReset().mockResolvedValue(application)
})
afterEach(() => {
  queryClient.clear()
  vi.restoreAllMocks()
})

it("drops the name when the next page is refused, also during a retry", async () => {
  serve((page) => (page === 1 ? records(1, 40) : refused))
  open()
  expect(await screen.findByText(/Eva Nováková/)).toBeVisible()

  await click("Page 2")
  expect(await screen.findByText("Could not load the access records")).toBeVisible()
  expect(name()).not.toBeInTheDocument()

  serve(() => never)
  await click("Try again")
  expect(screen.getByRole("status")).toBeInTheDocument()
  expect(name()).not.toBeInTheDocument()
})

it("does not bring back the earlier records after a refusal and the way back", async () => {
  serve((page) => (page === 1 ? records(1, 40) : refused))
  const router = open()
  await screen.findByRole("list")
  await click("Page 2")
  await screen.findByText("Could not load the access records")

  await userEvent.setup().click(screen.getByRole("link", { name: /Back/ }))
  await screen.findByText("detail")
  serve(() => never)
  act(() => router.history.back())

  expect(await screen.findByRole("status")).toBeInTheDocument()
  expect(screen.queryByRole("list")).not.toBeInTheDocument()
  expect(screen.queryByText(/Jana Svobodová/)).not.toBeInTheDocument()
  expect(name()).not.toBeInTheDocument()
})

it("does not bring back the first page when its reload was still running on the way back", async () => {
  let isHeld = false
  get.mockImplementation(
    (
      _: string,
      { searchParams, signal }: { searchParams: { page: number }; signal?: AbortSignal },
    ) => ({
      json: () => {
        if (searchParams.page > 1) return refused()
        if (!isHeld) return records(1, 40)()
        // As the real client: a held request ends only once it is aborted.
        return new Promise((_resolve, reject) => {
          signal?.addEventListener("abort", () => reject(new Error("aborted")))
        })
      },
    }),
  )
  const router = open()
  await screen.findByRole("list")
  isHeld = true
  act(() => void queryClient.refetchQueries({ queryKey: overviewKeys.all() }))
  await click("Page 2")
  await screen.findByText("Could not load the access records")

  await userEvent.setup().click(screen.getByRole("link", { name: /Back/ }))
  await screen.findByText("detail")
  act(() => router.history.back())

  expect(await screen.findByRole("status")).toBeInTheDocument()
  expect(screen.queryByRole("list")).not.toBeInTheDocument()
  expect(screen.queryByText(/Jana Svobodová/)).not.toBeInTheDocument()
})

it("hides the records once reading the application is refused", async () => {
  serve((page) => records(page, 20))
  open()
  await screen.findByRole("list")

  payment.mockImplementation(refused)
  await act(() => queryClient.refetchQueries({ queryKey: overviewKeys.applicationOwner("a1") }))

  expect(await screen.findByText("Could not load the access records")).toBeVisible()
  expect(screen.queryByRole("list")).not.toBeInTheDocument()
  expect(name()).not.toBeInTheDocument()
})

it("scrolls to the start of another page, not when the same one reloads", async () => {
  const scroll = vi.fn()
  Element.prototype.scrollIntoView = scroll
  serve((page) => records(page, 40))
  open()
  await screen.findByRole("list")

  await click("Page 2")
  await screen.findByText("21–40 / 40")
  await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1))

  await act(() => queryClient.refetchQueries({ queryKey: overviewKeys.all() }))
  expect(scroll).toHaveBeenCalledTimes(1)
})

it("does not show a page read earlier with an older total", async () => {
  serve((page) => records(page, 40))
  open()
  await screen.findByRole("list")
  await click("Page 2")
  await screen.findByText("21–40 / 40")

  serve((page) => records(page, 41))
  await click("Page 1")
  await screen.findByText("1–20 / 41")

  serve(() => never)
  await click("Page 2")

  expect(screen.getByText("21–40 / 41")).toBeInTheDocument()
  expect(screen.queryByRole("list")).not.toBeInTheDocument()
})

it("moves to the event of the application before any record is read", async () => {
  let answer: (value: typeof application) => void = () => undefined
  payment.mockImplementation(() => new Promise((resolve) => (answer = resolve)))
  serve((page) => records(page, 1))
  const router = open("e2")
  expect(await screen.findByRole("status")).toBeInTheDocument()
  expect(get).not.toHaveBeenCalled()

  act(() => answer(application))

  await waitFor(() =>
    expect(router.state.location.pathname).toBe(
      "/organizer/events/e1/applications/a1/health-access",
    ),
  )
  expect(await screen.findByRole("list")).toBeInTheDocument()
})

it("shows no record when the application cannot be read", async () => {
  payment.mockImplementation(refused)
  serve((page) => records(page, 1))
  open()

  expect(await screen.findByText("Could not load the access records")).toBeVisible()
  expect(get).not.toHaveBeenCalled()
})

it("keeps the pagination off until the first page is back", async () => {
  serve((page) => records(page, 60))
  open()
  await screen.findByRole("list")
  await click("Page 2")
  await screen.findByText("21–40 / 60")

  serve(() => never)
  await click("Page 1")

  expect(screen.getByRole("button", { name: "Page 3" })).toBeDisabled()
})

it("offers the way back only once the event of the application is confirmed", async () => {
  payment.mockImplementation(never)
  open("e2")

  expect(await screen.findByRole("status")).toBeInTheDocument()
  expect(screen.queryByRole("link", { name: /Back/ })).not.toBeInTheDocument()
})

it("wraps a long surname", async () => {
  payment.mockResolvedValue({ ...application, lastName: "N".repeat(60) })
  serve((page) => records(page, 1))
  open()

  expect(await screen.findByText(/NNNNN/)).toHaveClass("wrap-anywhere")
})
