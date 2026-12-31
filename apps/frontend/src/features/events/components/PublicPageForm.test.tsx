import { useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createBrowserHistory,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
  RouterContextProvider,
  RouterProvider,
} from "@tanstack/react-router"
import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ROUTES } from "@/app/routes"
import { notify } from "@/lib/notify"

import { type OrganizerEvent } from "@/features/events/api/events"
import { PublicPageForm } from "@/features/events/components/PublicPageForm"

vi.mock("@/lib/notify", () => ({
  notify: { success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() },
}))

// Radix's checkbox measures things jsdom doesn't have.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
  },
)

// Form tests share the HTTP responder below. The upload transport is exercised in a browser.
vi.mock("@/features/events/api/photo-upload", () => ({
  photoUploadTransport: () => globalThis.fetch,
}))

const event: OrganizerEvent = {
  id: "e1",
  organizationId: "o1",
  organizationName: "Alpine Collective",
  organizationContactEmail: "office@alpine.example",
  name: "Letní kemp Lipno 2027",
  description: "Týden v přírodě.",
  location: "Lipno nad Vltavou",
  contactEmail: "info@alpine.example",
  contactPhone: "+420 000 000 000",
  publishedInCatalog: false,
  photoFileName: null,
  publicToken: "tok123",
  createdAt: "2027-01-01T10:00:00.000Z",
  isFree: false,
  termCount: 2,
  startsOn: "2027-07-12",
  endsOn: "2027-07-25",
  applicationsOpen: false,
  scheduledRegistrationAt: null,
  registrationLaunchedAt: null,
  registrationOverdue: false,
  registrationPaused: false,
  registrationPausedAt: null,
  registrationPausedByName: null,
  registrationPauseNote: null,
  allTermsStarted: false,
  evaluationMode: "AUTOMATIC",
  evaluationModePending: false,
  cancellationStartsOn: null,
  cancellationTerms: null,
  paymentPeriodDays: 10,
  isPaymentDateFixed: false,
  automaticPaymentReminder: false,
  evaluationModeLocked: false,
  modules: { payments: true, documentsLogistics: true, economics: true },
  modulesLocked: false,
  hasApplications: false,
  missing: [],
  terms: [],
}

const term = (
  id: string,
  startsOn: string,
  endsOn: string,
  priceCzk: number,
  cancelledAt = null,
) => ({
  id,
  eventId: "e1",
  name: id,
  startsOn,
  endsOn,
  priceCzk,
  roomMode: "GENDERED",
  roomCount: 1,
  capacity: 10,
  confirmedCount: 0,
  teamCount: 0,
  waitlistedCount: 0,
  toEvaluateCount: 0,
  cancelledAt,
  cancelReason: null,
})

const readJson = async (request: Request): Promise<unknown> => {
  const text = await request.clone().text()
  return text ? (JSON.parse(text) as unknown) : null
}

type Sent = { method: string; url: string; body: unknown; headers: Headers }

const json = { headers: { "Content-Type": "application/json" } }
const jsonError = (statusCode: number, code: string) =>
  new Response(JSON.stringify({ statusCode, code }), { status: statusCode, ...json })

function renderForm(
  current: OrganizerEvent = event,
  respond: (sent: Sent) => Response = () => new Response(JSON.stringify(current)),
  history = createMemoryHistory(),
) {
  const sent: Sent[] = []
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    if (request.method === "GET") {
      if (request.url.endsWith("/photo")) {
        return new Response(new Uint8Array([137, 80, 78, 71]), {
          headers: { "Content-Type": "image/png" },
        })
      }
      return new Response(
        JSON.stringify([
          term("t1", "2027-07-12", "2027-07-18", 4900),
          term("t2", "2027-07-19", "2027-07-25", 5600),
          term("t3", "2027-08-01", "2027-08-07", 1, "2027-02-01T00:00:00.000Z" as never),
        ]),
        json,
      )
    }
    const isImage = request.headers.get("Content-Type")?.startsWith("image/")
    const item = {
      method: request.method,
      url: request.url,
      body: isImage ? await request.clone().blob() : await readJson(request),
      headers: request.headers,
    }
    sent.push(item)
    return respond(item)
  })
  const router = createRouter({ routeTree: createRootRoute(), history })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterContextProvider router={router}>
        <PublicPageForm event={current} />
      </RouterContextProvider>
    </QueryClientProvider>,
  )
  return sent
}

const open = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Public details" }))

const choosePhoto = (file: File) =>
  userEvent.upload(screen.getByTestId("upload-input"), file, { applyAccept: false })

// Started terms drop out of the list, so "today" has to stand still before the terms above.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2027-01-15T12:00:00Z"))
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe("PublicPageForm", () => {
  it("is closed until the section is opened", async () => {
    renderForm()
    const user = userEvent.setup()

    expect(screen.getByRole("button", { name: "Public details" })).toHaveAttribute(
      "aria-expanded",
      "false",
    )
    expect(screen.queryByLabelText("Event name")).not.toBeInTheDocument()

    await open(user)

    expect(screen.getByLabelText("Event name")).toHaveValue("Letní kemp Lipno 2027")
  })

  it("links to term management and previews an accessible event", async () => {
    renderForm({ ...event, applicationsOpen: true })
    await open(userEvent.setup())
    expect(screen.getByRole("link", { name: "Edit terms and prices" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/terms",
    )
    expect(screen.getByRole("link", { name: "Edit terms and prices" })).not.toHaveAttribute(
      "target",
    )
    expect(screen.getByRole("link", { name: "Preview public page" })).toHaveAttribute(
      "href",
      "/events/tok123",
    )
  })

  it("asks before leaving for terms and keeps the edits if the user stays", async () => {
    renderForm()
    const user = userEvent.setup()
    await open(user)
    const name = screen.getByLabelText("Event name")
    await user.type(name, " 2028")
    const link = screen.getByRole("link", { name: "Edit terms and prices" })

    await user.click(link)
    expect(screen.getByRole("dialog", { name: "Discard changes?" })).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Keep editing" }))
    expect(name).toHaveValue("Letní kemp Lipno 2027 2028")
  })

  it("continues to the terms page after confirming discard", async () => {
    const history = createMemoryHistory()
    renderForm(event, undefined, history)
    const user = userEvent.setup()
    await open(user)
    await user.type(screen.getByLabelText("Event name"), " 2028")
    await user.click(screen.getByRole("link", { name: "Edit terms and prices" }))
    await user.click(screen.getByRole("button", { name: "Discard changes" }))
    await vi.waitFor(() => expect(history.location.pathname).toBe("/organizer/events/e1/terms"))
  })

  it("shows the saved content with the catalog switched off by default", async () => {
    renderForm()
    await open(userEvent.setup())

    expect(screen.getByLabelText("Description")).toHaveValue("Týden v přírodě.")
    expect(screen.getByLabelText("Venue")).toHaveValue("Lipno nad Vltavou")
    expect(screen.getByLabelText("Contact e-mail")).toHaveValue("info@alpine.example")
    expect(screen.getByLabelText("Contact phone")).toHaveValue("+420 000 000 000")
    expect(
      screen.getByRole("checkbox", { name: "List the event in the catalog" }),
    ).not.toBeChecked()
    expect(screen.getByText("Add an event photo")).toBeInTheDocument()
  })

  it("offers the organization's e-mail until the event has its own", async () => {
    renderForm({ ...event, contactEmail: null })
    const user = userEvent.setup()
    await open(user)

    const email = screen.getByLabelText("Contact e-mail")
    const hint = "The suggested organization e-mail address is saved only if you enter it."
    expect(email).toHaveAttribute("placeholder", "office@alpine.example")
    expect(email).toHaveValue("")
    expect(email).toHaveAccessibleDescription(hint)

    await user.type(email, "info@alpine.example")
    expect(screen.queryByText(hint)).not.toBeInTheDocument()
    await user.clear(email)
    expect(email).toHaveAccessibleDescription(hint)

    await user.click(screen.getByRole("checkbox", { name: "List the event in the catalog" }))
    await user.click(screen.getByRole("button", { name: "Save public details" }))
    expect(email).toHaveAccessibleDescription(
      `Fill this in before listing the event in the catalog. ${hint}`,
    )
  })

  it("does not offer an organization e-mail the API would refuse", async () => {
    renderForm({
      ...event,
      contactEmail: null,
      organizationContactEmail: `${"a".repeat(201)}@x.cz`,
    })
    await open(userEvent.setup())

    expect(screen.getByLabelText("Contact e-mail")).toHaveAttribute("placeholder", "")
    expect(screen.getByLabelText("Contact e-mail")).not.toHaveAccessibleDescription()
  })

  it("keeps the event's own e-mail over the organization's", async () => {
    renderForm()
    await open(userEvent.setup())

    expect(screen.getByLabelText("Contact e-mail")).toHaveValue("info@alpine.example")
    expect(screen.getByLabelText("Contact e-mail")).not.toHaveAccessibleDescription()
  })

  it("lists the offered terms with their prices, not the cancelled ones", async () => {
    renderForm()
    await open(userEvent.setup())

    const items = await screen.findAllByRole("listitem")
    expect(items[0]?.textContent).toMatch(/12.*18\sJul\s2027.*CZK\s4,900/)
    expect(items[1]?.textContent).toMatch(/19.*25\sJul\s2027.*CZK\s5,600/)
    expect(screen.queryByText(/CZK 1$/)).not.toBeInTheDocument()
  })

  it("lists only the terms that have not started yet (D-271)", async () => {
    vi.setSystemTime(new Date("2027-07-12T08:00:00Z"))
    renderForm()
    await open(userEvent.setup())

    const items = await screen.findAllByRole("listitem")
    expect(items).toHaveLength(1)
    expect(items[0]?.textContent).toMatch(/CZK\s5,600/)
  })

  it("explains why an event with every term started is not in the catalog (D-271, D-284)", async () => {
    vi.setSystemTime(new Date("2027-08-01T08:00:00Z"))
    const reason = "The event is not in the catalog because all its terms have already started."
    const closed = { ...event, publishedInCatalog: false, allTermsStarted: true }
    const sent = renderForm(closed)
    const user = userEvent.setup()

    // On the card before it is opened, also for an event that is not published.
    expect(screen.getByText(reason)).toBeInTheDocument()
    expect(screen.getByText("Not listed")).toBeInTheDocument()

    await open(user)
    expect(await screen.findByText("No term is on offer.")).toBeInTheDocument()
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Preview public page" })).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Save public details" }))
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    await vi.waitFor(() =>
      expect(notify.success).toHaveBeenCalledWith("Public details are saved.", reason),
    )
  })

  it("saves the edited content, closes the section and confirms with a toast", async () => {
    const saved = { ...event, location: "Praha", publishedInCatalog: true, applicationsOpen: true }
    const sent = renderForm(event, () => new Response(JSON.stringify(saved)))
    const user = userEvent.setup()
    await open(user)

    await user.clear(screen.getByLabelText("Venue"))
    await user.type(screen.getByLabelText("Venue"), "Praha ")
    await user.click(screen.getByRole("checkbox", { name: "List the event in the catalog" }))
    await user.click(screen.getByRole("button", { name: "Save public details" }))

    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.method).toBe("PATCH")
    expect(sent[0]!.url).toContain("/organizer/events/e1/public-page")
    expect(sent[0]!.body).toEqual({ location: "Praha ", publishedInCatalog: true })
    await vi.waitFor(() =>
      expect(notify.success).toHaveBeenCalledWith(
        "Public details are saved.",
        "The event is listed in the catalog. The public event page shows the same details.",
      ),
    )
    expect(screen.getByRole("button", { name: "Public details" })).toHaveAttribute(
      "aria-expanded",
      "false",
    )
    await open(user)
    expect(screen.getByLabelText("Venue")).toHaveValue("Praha")
  })

  it.each([
    {
      publishedInCatalog: true,
      applicationsOpen: true,
      badge: "Listed in the catalog",
      reason: null,
    },
    {
      publishedInCatalog: true,
      applicationsOpen: false,
      badge: "Not listed",
      reason: "The event will appear in the catalog once registration is working.",
    },
    {
      publishedInCatalog: false,
      applicationsOpen: true,
      badge: "Not listed",
      reason:
        "The event is not listed in the catalog. People can apply via the public application form.",
    },
    {
      publishedInCatalog: false,
      applicationsOpen: false,
      badge: "Not listed",
      reason: "You have not published the event in the catalog.",
    },
  ])(
    "shows catalog status and reason on the closed card ($publishedInCatalog, $applicationsOpen)",
    ({ badge, reason, ...state }) => {
      renderForm({ ...event, ...state })

      const card = screen.getByRole("button", { name: "Public details" })
      expect(card).toHaveAttribute("aria-expanded", "false")
      expect(card).toHaveTextContent(badge)
      const descriptionIds = card.getAttribute("aria-describedby")?.split(/\s+/)
      expect(descriptionIds).toHaveLength(reason ? 2 : 1)
      for (const id of descriptionIds ?? []) {
        expect(document.getElementById(id)).toBeInTheDocument()
      }
      if (reason) {
        expect(card).toHaveAccessibleDescription(expect.stringContaining(reason) as string)
        expect(screen.getByText(reason)).toBeVisible()
      } else {
        expect(card).toHaveAccessibleDescription(
          "Name, description, venue, photo and contacts shown on the event page.",
        )
      }
    },
  )

  it("confirms the save without repeating the reason shown on the card", async () => {
    renderForm({ ...event, publishedInCatalog: true })
    const user = userEvent.setup()
    await open(user)
    await user.click(screen.getByRole("button", { name: "Save public details" }))

    await vi.waitFor(() => expect(notify.success).toHaveBeenCalledWith("Public details are saved."))
    expect(
      screen.getByText("The event will appear in the catalog once registration is working."),
    ).toBeVisible()
  })

  it("shows what is wrong under the fields and sends nothing", async () => {
    const sent = renderForm()
    const user = userEvent.setup()
    await open(user)

    await user.clear(screen.getByLabelText("Event name"))
    await user.clear(screen.getByLabelText("Contact e-mail"))
    await user.type(screen.getByLabelText("Contact e-mail"), "nope")
    await user.clear(screen.getByLabelText("Contact phone"))
    await user.type(screen.getByLabelText("Contact phone"), "abc")
    await user.click(screen.getByRole("button", { name: "Save public details" }))

    expect(await screen.findByText("Enter the event name.")).toBeInTheDocument()
    expect(screen.getByText("Enter a valid e-mail address.")).toBeInTheDocument()
    expect(screen.getByText(/Enter a valid phone number/)).toBeInTheDocument()
    expect(screen.getByLabelText("Contact e-mail")).toHaveAccessibleDescription(
      "Enter a valid e-mail address.",
    )
    expect(sent).toHaveLength(0)

    await user.type(screen.getByLabelText("Event name"), "Kemp")
    expect(screen.queryByText("Enter the event name.")).not.toBeInTheDocument()
  })

  it("asks for description, venue and e-mail before the catalog", async () => {
    const sent = renderForm({
      ...event,
      description: null,
      location: null,
      contactEmail: null,
      organizationContactEmail: null,
    })
    const user = userEvent.setup()
    await open(user)

    await user.click(screen.getByRole("checkbox", { name: "List the event in the catalog" }))
    await user.click(screen.getByRole("button", { name: "Save public details" }))

    expect(
      await screen.findAllByText("Fill this in before listing the event in the catalog."),
    ).toHaveLength(3)
    expect(sent).toHaveLength(0)
  })

  it("shows a server error above the buttons and keeps the section open", async () => {
    renderForm(event, () => jsonError(500, "INTERNAL"))
    const user = userEvent.setup()
    await open(user)

    await user.click(screen.getByRole("button", { name: "Save public details" }))

    expect(await screen.findByText("The public details could not be saved")).toBeInTheDocument()
    expect(notify.success).not.toHaveBeenCalled()
  })

  it("closes the section and puts the saved content back on Cancel", async () => {
    renderForm()
    const user = userEvent.setup()
    await open(user)

    await user.type(screen.getByLabelText("Venue"), " u řeky")
    await user.click(screen.getByRole("button", { name: "Cancel" }))
    expect(screen.queryByLabelText("Venue")).not.toBeInTheDocument()

    await open(user)
    expect(screen.getByLabelText("Venue")).toHaveValue("Lipno nad Vltavou")
  })

  it("sends a chosen photo at once and confirms it", async () => {
    const withPhoto = { ...event, photoFileName: "lipno-2027.jpg" }
    const sent = renderForm(event, () => new Response(JSON.stringify(withPhoto)))
    await open(userEvent.setup())

    await choosePhoto(new File(["jpg"], "lipno-2027.jpg", { type: "image/jpeg" }))

    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.url).toContain("/organizer/events/e1/photo")
    expect(sent[0]!.headers.get("Content-Type")).toBe("image/jpeg")
    expect(sent[0]!.headers.get("X-File-Name")).toBe("lipno-2027.jpg")
    await vi.waitFor(() => expect(notify.success).toHaveBeenCalledWith("Photo uploaded"))
  })

  it("shows an uploaded photo with its preview and file name", async () => {
    renderForm({ ...event, photoFileName: "lipno-2027.jpg" })
    await open(userEvent.setup())

    expect(screen.getByText("Photo uploaded")).toBeInTheDocument()
    expect(screen.getByText("lipno-2027.jpg")).toBeInTheDocument()
    await vi.waitFor(() =>
      expect(document.body.querySelector("img")?.getAttribute("src")).toMatch(/^data:image\/png/),
    )
  })

  it("explains a photo of the wrong type under the upload and sends nothing", async () => {
    const sent = renderForm()
    await open(userEvent.setup())

    await choosePhoto(new File(["gif"], "anim.gif", { type: "image/gif" }))

    expect(
      await screen.findByText("The photo has to be a JPG, JPEG or PNG image."),
    ).toBeInTheDocument()
    expect(sent).toHaveLength(0)
  })

  it("explains a photo over 2 MB under the upload and sends nothing", async () => {
    const sent = renderForm()
    await open(userEvent.setup())
    const big = new File([new Uint8Array(2 * 1024 * 1024 + 1)], "big.png", { type: "image/png" })

    await choosePhoto(big)

    expect(await screen.findByText(/The photo is too large/)).toBeInTheDocument()
    expect(sent).toHaveLength(0)
  })

  it("shows the server's reason when it refuses the photo, and lets another be chosen", async () => {
    let calls = 0
    const withPhoto = { ...event, photoFileName: "ok.png" }
    renderForm(event, () => {
      calls += 1
      return calls === 1
        ? jsonError(413, "PHOTO_TOO_LARGE")
        : new Response(JSON.stringify(withPhoto))
    })
    await open(userEvent.setup())

    await choosePhoto(new File(["png"], "a.png", { type: "image/png" }))
    expect(await screen.findByText(/The photo is too large/)).toBeInTheDocument()

    await choosePhoto(new File(["png"], "ok.png", { type: "image/png" }))
    await vi.waitFor(() => expect(calls).toBe(2))
    await vi.waitFor(() =>
      expect(screen.queryByText(/The photo is too large/)).not.toBeInTheDocument(),
    )
  })

  it("says in the upload that a photo can be at most 2 MB, and offers no removal without one", async () => {
    renderForm()
    await open(userEvent.setup())

    expect(screen.getByText("JPG, JPEG or PNG, up to 2 MB.")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Remove photo" })).not.toBeInTheDocument()
  })

  it("removes an uploaded photo", async () => {
    const sent = renderForm({ ...event, photoFileName: "lipno-2027.jpg" }, () => {
      return new Response(JSON.stringify(event))
    })
    const user = userEvent.setup()
    await open(user)

    await user.click(screen.getByRole("button", { name: "Remove photo" }))

    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]!.method).toBe("DELETE")
    expect(sent[0]!.url).toContain("/organizer/events/e1/photo")
    await vi.waitFor(() => expect(notify.success).toHaveBeenCalledWith("Photo removed"))
  })
})

// A router with real pages: the side menu and the browser's back button leave the settings.
describe("PublicPageForm leaving the page", () => {
  // The page reloads the event: call `reload` to hand the form a changed one.
  let reload: (next: OrganizerEvent) => void = () => undefined
  function Reloading() {
    const [shown, setShown] = useState(event)
    reload = (next) => act(() => setShown(next))
    return <PublicPageForm event={shown} />
  }

  async function renderPage() {
    const root = createRootRoute({
      component: () => (
        <>
          <Link to={ROUTES.organizer.events}>Events</Link>
          <Outlet />
        </>
      ),
    })
    const page = (path: string, component: () => React.ReactNode) =>
      createRoute({ getParentRoute: () => root, path, component })
    // The memory history lets "back" through, so this is the browser one.
    window.history.replaceState(null, "", "/before")
    const history = createBrowserHistory()
    const router = createRouter({
      routeTree: root.addChildren([
        page("/settings", () => <Reloading />),
        page(ROUTES.organizer.events, () => <p>Events page</p>),
        page("/before", () => <p>Previous page</p>),
      ]),
      history,
    })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
    const user = userEvent.setup()
    await screen.findByText("Previous page")
    act(() => history.push("/settings"))
    await user.click(await screen.findByRole("button", { name: "Public details" }))
    return { user, history }
  }

  const leaveBy = {
    "a side menu link": (user: ReturnType<typeof userEvent.setup>) =>
      user.click(screen.getByRole("link", { name: "Events" })),
    "the browser's back button": (_: unknown, history: { back: () => void }) =>
      act(() => history.back()),
  }

  it.each([
    ["a side menu link", "Events page"],
    ["the browser's back button", "Previous page"],
  ] as const)("asks before leaving by %s", async (way, destination) => {
    const { user, history } = await renderPage()
    await user.type(screen.getByLabelText("Event name"), " 2028")

    await leaveBy[way](user, history)
    await user.click(await screen.findByRole("button", { name: "Keep editing" }))
    expect(screen.getByLabelText("Event name")).toHaveValue("Letní kemp Lipno 2027 2028")

    await leaveBy[way](user, history)
    await user.click(await screen.findByRole("button", { name: "Discard changes" }))
    expect(await screen.findByText(destination)).toBeInTheDocument()
  })

  it("still asks after the section with the edits was closed", async () => {
    const { user } = await renderPage()
    await user.type(screen.getByLabelText("Event name"), " 2028")
    await user.click(screen.getByRole("button", { name: "Public details" }))

    await user.click(screen.getByRole("link", { name: "Events" }))

    expect(await screen.findByRole("dialog", { name: "Discard changes?" })).toBeVisible()
  })

  it("leaves without asking right after a save, before the event is reloaded", async () => {
    // The event prop never changes here, like the detail that is still being fetched.
    const saved = { ...event, name: "Letní kemp Lipno 2027 2028" }
    vi.spyOn(globalThis, "fetch").mockImplementation((input) =>
      Promise.resolve(
        (input as Request).method === "PATCH"
          ? new Response(JSON.stringify(saved), json)
          : new Response("[]", json),
      ),
    )
    const { user } = await renderPage()
    await user.type(screen.getByLabelText("Event name"), " 2028")
    await user.click(screen.getByRole("button", { name: "Save public details" }))
    await vi.waitFor(() => expect(notify.success).toHaveBeenCalled())

    await user.click(screen.getByRole("link", { name: "Events" }))

    expect(await screen.findByText("Events page")).toBeInTheDocument()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("takes over an event changed elsewhere and leaves without asking when nothing is typed", async () => {
    const { user } = await renderPage()

    reload({ ...event, name: "Přejmenováno jinde" })

    expect(screen.getByLabelText("Event name")).toHaveValue("Přejmenováno jinde")
    await user.click(screen.getByRole("link", { name: "Events" }))
    expect(await screen.findByText("Events page")).toBeInTheDocument()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("keeps what is typed when the event changes elsewhere, and still asks", async () => {
    const { user } = await renderPage()
    await user.type(screen.getByLabelText("Event name"), " 2028")

    reload({ ...event, name: "Přejmenováno jinde" })

    expect(screen.getByLabelText("Event name")).toHaveValue("Letní kemp Lipno 2027 2028")
    await user.click(screen.getByRole("link", { name: "Events" }))
    expect(await screen.findByRole("dialog", { name: "Discard changes?" })).toBeVisible()
  })

  it("takes over the change from elsewhere once the typing is undone by hand", async () => {
    const { user } = await renderPage()
    await user.type(screen.getByLabelText("Event name"), " 2028")
    reload({ ...event, contactEmail: "new@alpine.example" })

    await user.type(screen.getByLabelText("Event name"), "{Backspace>5}")

    expect(screen.getByLabelText("Contact e-mail")).toHaveValue("new@alpine.example")
    await user.click(screen.getByRole("link", { name: "Events" }))
    expect(await screen.findByText("Events page")).toBeInTheDocument()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("sends only local edits and adopts the other organizer's saved change", async () => {
    const name = "Letní kemp Lipno 2027 2028"
    const contactEmail = "new@alpine.example"
    const saved = { ...event, name, contactEmail }
    const writes: unknown[] = []
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const request = input as Request
      if (request.method !== "PATCH") return new Response("[]", json)
      writes.push(await readJson(request))
      return new Response(JSON.stringify(saved), json)
    })
    const { user } = await renderPage()
    await user.type(screen.getByLabelText("Event name"), " 2028")
    reload({ ...event, contactEmail })

    await user.click(screen.getByRole("button", { name: "Save public details" }))
    await vi.waitFor(() => expect(notify.success).toHaveBeenCalled())
    await user.click(screen.getByRole("button", { name: "Public details" }))

    expect(writes).toEqual([{ name }])
    expect(screen.getByLabelText("Event name")).toHaveValue(name)
    expect(screen.getByLabelText("Contact e-mail")).toHaveValue(contactEmail)
  })

  it("puts the current event back on Cancel after it changed elsewhere while typing", async () => {
    const { user } = await renderPage()
    await user.type(screen.getByLabelText("Event name"), " 2028")
    reload({ ...event, name: "Přejmenováno jinde" })

    await user.click(screen.getByRole("button", { name: "Cancel" }))
    await user.click(screen.getByRole("button", { name: "Public details" }))

    expect(screen.getByLabelText("Event name")).toHaveValue("Přejmenováno jinde")
    await user.click(screen.getByRole("link", { name: "Events" }))
    expect(await screen.findByText("Events page")).toBeInTheDocument()
  })

  it("leaves without asking when nothing was changed", async () => {
    const { user } = await renderPage()

    await user.click(screen.getByRole("link", { name: "Events" }))

    expect(await screen.findByText("Events page")).toBeInTheDocument()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
})
