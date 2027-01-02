import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { ApplicationReturnSearch } from "@/lib/application-detail-link"

import { ApplicationTransport } from "@/features/transport/components/ApplicationTransport/ApplicationTransport"

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
  },
)
Element.prototype.hasPointerCapture = () => false
Element.prototype.scrollIntoView = vi.fn()

const offer = {
  participantName: "Jana Nováková",
  eventName: "Letní kemp",
  terms: [
    {
      termId: "term1",
      termName: "Letní týden",
      startsOn: "2027-07-12",
      endsOn: "2027-07-18",
      status: "CONFIRMED",
      selectedTransportId: null,
      isEditable: true,
      options: [
        {
          id: "t1",
          kind: "SCHEDULED",
          instructions: null,
          name: "Autobus z Prahy",
          departurePlace: "Praha, Černý Most",
          departureAt: "2027-07-12T06:00:00.000Z",
        },
      ],
    },
  ],
}

function renderPage(
  data: typeof offer = offer,
  props: ApplicationReturnSearch & { writer?: "organizer"; eventId?: string } = {},
) {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
    const method = input instanceof Request ? input.method : (init?.method ?? "GET")
    return Promise.resolve(
      method === "PUT"
        ? new Response(null, { status: 204 })
        : new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json" } }),
    )
  })
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => (
      <ApplicationTransport
        applicationId="a1"
        {...props}
      />
    ),
  })
  const detail = createRoute({
    getParentRoute: () => root,
    path: "/participant/applications/$applicationId",
    component: () => <p>Application detail</p>,
  })
  const organizerDetail = createRoute({
    getParentRoute: () => root,
    path: "/organizer/events/$eventId/applications/$applicationId",
    component: () => <p>Organizer detail</p>,
  })
  const router = createRouter({
    routeTree: root.addChildren([page, detail, organizerDetail]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { fetchMock, router }
}

afterEach(() => vi.restoreAllMocks())

describe("ApplicationTransport", () => {
  it("focuses the linked term when only the hash changes and tolerates a stale link", async () => {
    const { router } = renderPage({
      ...offer,
      terms: [...offer.terms, { ...offer.terms[0]!, termId: "term2", termName: "Second" }],
    })
    await screen.findByRole("dialog")
    await router.navigate({ to: "/", hash: "transport-term2" })
    await waitFor(() => expect(document.getElementById("transport-term2")).toHaveFocus())
    await router.navigate({ to: "/", hash: "transport-removed" })
    expect(await screen.findByText(/no longer available for the selected term/)).toBeVisible()
  })

  it("identifies the other term when the linked term no longer has a choice", async () => {
    const { router } = renderPage(offer)
    await screen.findByRole("combobox")
    await router.navigate({ to: "/", hash: "transport-removed" })
    expect(await screen.findByText(/no longer available for the selected term/)).toBeVisible()
    expect(screen.getByRole("heading", { name: /Letní týden/ })).not.toHaveClass("sr-only")
  })

  it("closes with Escape without saving the selection", async () => {
    const { fetchMock } = renderPage()
    await screen.findByRole("dialog", { name: "Choose transport" })
    await userEvent.keyboard("{Escape}")
    expect(await screen.findByText("Application detail")).toBeInTheDocument()
    expect(
      fetchMock.mock.calls.some(([input]) => input instanceof Request && input.method === "PUT"),
    ).toBe(false)
  })

  it("returns to the application once the choice is saved", async () => {
    renderPage()
    await userEvent.click(await screen.findByRole("combobox", { name: "Transport" }))
    await userEvent.click(await screen.findByRole("option", { name: "Autobus z Prahy" }))
    await userEvent.click(screen.getByRole("button", { name: "Save transport choice" }))

    expect(await screen.findByText("Application detail")).toBeInTheDocument()
  })

  it("cannot be changed once the term is over (D-192)", async () => {
    renderPage({ ...offer, terms: [{ ...offer.terms[0]!, isEditable: false }] })
    expect(await screen.findByRole("combobox", { name: "Transport" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Save transport choice" })).toBeDisabled()
  })

  it("lets the organizer choose for the participant and returns to the organizer's detail (D-191)", async () => {
    const returnSearch = {
      from: "transport",
      transportId: "ride-1",
      listSearch: "?q=Jana&page=2",
    } as const
    const { fetchMock, router } = renderPage(offer, {
      writer: "organizer",
      eventId: "e1",
      ...returnSearch,
    })
    await userEvent.click(await screen.findByRole("combobox", { name: "Transport" }))
    await userEvent.click(await screen.findByRole("option", { name: "Autobus z Prahy" }))
    const save = screen.getByRole("button", { name: "Save transport choice" })
    await waitFor(() => {
      expect(save).toBeEnabled()
    })
    await userEvent.click(save)

    expect(await screen.findByText("Organizer detail")).toBeInTheDocument()
    expect(router.state.location.search).toEqual(returnSearch)
    const urls = fetchMock.mock.calls.map(([input]) => (input instanceof Request ? input.url : ""))
    expect(urls.some((url) => url.includes("/organizer/applications/a1/transport"))).toBe(true)
    expect(urls.some((url) => url.includes("/participant/"))).toBe(false)
  })

  it("warns the organizer that a full ride will be exceeded by the choice, but not for the ride already chosen", async () => {
    const ride = (id: string, exceededByNextChoice: number) => ({
      id,
      kind: "SCHEDULED",
      name: id === "t1" ? "Autobus z Prahy" : "Vlak z Brna",
      departurePlace: "Praha",
      departureAt: "2027-07-12T06:00:00.000Z",
      instructions: null,
      participantsCount: 45,
      capacity: 45,
      exceededBy: exceededByNextChoice,
      exceededByNextChoice,
      absent: [],
    })
    const twoRides = {
      ...offer,
      terms: [
        {
          ...offer.terms[0]!,
          selectedTransportId: "t2",
          options: [
            offer.terms[0]!.options[0]!,
            { ...offer.terms[0]!.options[0]!, id: "t2", name: "Vlak z Brna" },
          ],
        },
      ],
    }
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = input instanceof Request ? input.url : String(input)
      const body = url.includes("/applications/")
        ? twoRides
        : {
            eventName: "Letní kemp",
            terms: [
              {
                termId: "term1",
                termName: "Letní týden",
                startsOn: "2027-07-12",
                endsOn: "2027-07-18",
                transports: [ride("t1", 1), ride("t2", 1)],
              },
            ],
          }
      return Promise.resolve(Response.json(body))
    })
    const root = createRootRoute()
    const router = createRouter({
      routeTree: root.addChildren([
        createRoute({
          getParentRoute: () => root,
          path: "/",
          component: () => (
            <ApplicationTransport
              applicationId="a1"
              writer="organizer"
              eventId="e1"
            />
          ),
        }),
      ]),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    const combobox = await screen.findByRole("combobox", { name: "Transport" })
    // The ride the participant already has is not made fuller by saving it again.
    expect(screen.queryByText(/Over capacity after your choice/)).not.toBeInTheDocument()
    await userEvent.click(combobox)
    await userEvent.click(await screen.findByRole("option", { name: "Autobus z Prahy" }))
    expect(await screen.findByText(/Over capacity after your choice: 1/)).toBeVisible()
  })

  describe("while the organizer's view of the capacity is not there", () => {
    function renderOrganizer(eventTransport: () => Promise<Response>) {
      vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
        const url = input instanceof Request ? input.url : String(input)
        return url.includes("/applications/")
          ? Promise.resolve(Response.json(offer))
          : eventTransport()
      })
      const root = createRootRoute()
      const router = createRouter({
        routeTree: root.addChildren([
          createRoute({
            getParentRoute: () => root,
            path: "/",
            component: () => (
              <ApplicationTransport
                applicationId="a1"
                writer="organizer"
                eventId="e1"
              />
            ),
          }),
        ]),
        history: createMemoryHistory({ initialEntries: ["/"] }),
      })
      render(
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
        >
          <RouterProvider router={router} />
        </QueryClientProvider>,
      )
    }

    async function choose() {
      await userEvent.click(await screen.findByRole("combobox", { name: "Transport" }))
      await userEvent.click(await screen.findByRole("option", { name: "Autobus z Prahy" }))
    }

    it("does not let the choice be saved before the capacity is known", async () => {
      renderOrganizer(() => new Promise<Response>(() => undefined))
      await choose()
      expect(screen.getByRole("button", { name: "Save transport choice" })).toBeDisabled()
    })

    it("says the warning may be missing when the capacity could not be loaded, and still saves", async () => {
      renderOrganizer(() => Promise.resolve(new Response(null, { status: 500 })))
      await choose()
      expect(await screen.findByText(/could not be loaded/)).toBeVisible()
      expect(screen.getByRole("button", { name: "Save transport choice" })).toBeEnabled()
    })
  })

  it("says so when no term of the application offers transport", async () => {
    renderPage({ ...offer, terms: [{ ...offer.terms[0]!, options: [] }] })
    expect(await screen.findByText(/No transport is offered/)).toBeVisible()
  })

  it("drops a transport deleted meanwhile from the choices and still saves the others", async () => {
    const twoTerms = {
      ...offer,
      terms: [
        offer.terms[0]!,
        {
          ...offer.terms[0]!,
          termId: "term2",
          termName: "Druhý týden",
          options: [{ ...offer.terms[0]!.options[0]!, id: "t2", name: "Vlak z Brna" }],
        },
      ],
    }
    let current: typeof twoTerms = twoTerms
    const puts: string[] = []
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const request = input instanceof Request ? input : new Request(input, init)
      if (request.method !== "PUT") {
        return new Response(JSON.stringify(current), {
          headers: { "Content-Type": "application/json" },
        })
      }
      const body = (await request.json()) as { termId: string; transportId: string }
      puts.push(`${body.termId}:${body.transportId}`)
      if (body.transportId === "t1") {
        // The organizer deleted the only option of the first term.
        current = {
          ...twoTerms,
          terms: [{ ...twoTerms.terms[0]!, options: [] }, twoTerms.terms[1]!],
        }
        return new Response(JSON.stringify({ statusCode: 409, code: "TRANSPORT_UNAVAILABLE" }), {
          status: 409,
          headers: { "Content-Type": "application/json" },
        })
      }
      return new Response(null, { status: 204 })
    })
    const root = createRootRoute()
    const router = createRouter({
      routeTree: root.addChildren([
        createRoute({
          getParentRoute: () => root,
          path: "/",
          component: () => <ApplicationTransport applicationId="a1" />,
        }),
        createRoute({
          getParentRoute: () => root,
          path: "/participant/applications/$applicationId",
          component: () => <p>Application detail</p>,
        }),
      ]),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
    const user = userEvent.setup()
    const [first, second] = await screen.findAllByRole("combobox")
    await user.click(first!)
    await user.click(await screen.findByRole("option", { name: "Autobus z Prahy" }))
    await user.click(second!)
    await user.click(await screen.findByRole("option", { name: "Vlak z Brna" }))
    await user.click(screen.getByRole("button", { name: "Save transport choice" }))
    await waitFor(() => {
      expect(screen.getAllByRole("combobox")).toHaveLength(1)
    })

    await user.click(screen.getByRole("button", { name: "Save transport choice" }))
    expect(await screen.findByText("Application detail")).toBeInTheDocument()
    expect(puts.filter((put) => put === "term1:t1")).toHaveLength(1)
  })
})
