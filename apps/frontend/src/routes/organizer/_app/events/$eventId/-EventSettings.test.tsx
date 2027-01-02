import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import { eventQueryOptions } from "@/features/events/api/events"
import type { RegistrationPauseAction } from "@/features/events/api/registration-pause"
import { EventSetup } from "@/features/events/components/EventSetup"

import { EventSettings } from "./-EventSettings"

// Radix's radio group measures things jsdom doesn't have.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
  },
)

const event = {
  id: "e1",
  organizationId: "o1",
  organizationName: "Kemp Lipno",
  organizationContactEmail: null,
  name: "Jarní víkend Lipno 2027",
  description: null,
  location: null,
  contactEmail: null,
  contactPhone: null,
  publishedInCatalog: false,
  photoFileName: null,
  publicToken: "tok123",
  createdAt: "2027-01-01T10:00:00.000Z",
  isFree: false,
  termCount: 0,
  startsOn: null,
  endsOn: null,
  applicationsOpen: false,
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
  missing: ["TERM", "ROOM"],
  terms: [],
}

vi.mock("@/lib/notify", async (importOriginal) => {
  const original = await importOriginal<{ notify: Record<string, unknown> }>()
  return { notify: { ...original.notify, success: vi.fn() } }
})

// The public details form guards navigation, which needs a router.
const router = createRouter({ routeTree: createRootRoute(), history: createMemoryHistory() })

function renderSettings(current: object, patchResponse?: () => Response) {
  const json = { headers: { "Content-Type": "application/json" } }
  const patches: { url: string; body: unknown }[] = []
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const method = input instanceof Request ? input.method : (init?.method ?? "GET")
    if (method === "PATCH" && patchResponse) {
      const request = input as Request
      patches.push({ url: request.url, body: await request.clone().json() })
      return patchResponse()
    }
    const url = input instanceof Request ? input.url : String(input)
    return new Response(JSON.stringify(url.endsWith("/terms") ? [] : current), json)
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterContextProvider router={router}>
        <EventSettings
          eventId="e1"
          shouldShowApplications
        />
      </RouterContextProvider>
    </QueryClientProvider>,
  )
  return patches
}

function renderCancellation(start: string | null = null, isHeld = false) {
  const json = { headers: { "Content-Type": "application/json" } }
  const writes: unknown[] = []
  let release: () => void = vi.fn()
  const gate = isHeld ? new Promise<void>((resolve) => (release = resolve)) : null
  let current = { ...event, cancellationStartsOn: start }
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    if (request.method === "PUT" && request.url.endsWith("/cancellation-start")) {
      const body = (await request.clone().json()) as { cancellationStartsOn: string | null }
      await gate
      writes.push(body)
      current = { ...current, cancellationStartsOn: body.cancellationStartsOn }
      return new Response(JSON.stringify(current), json)
    }
    return new Response(JSON.stringify(request.url.endsWith("/terms") ? [] : current), json)
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <RouterContextProvider router={router}>
        <EventSettings
          eventId="e1"
          shouldShowApplications
        />
      </RouterContextProvider>
    </QueryClientProvider>,
  )
  return {
    writes,
    release,
    refetch: async (start: string | null) => {
      current = { ...current, cancellationStartsOn: start }
      await act(() => client.invalidateQueries({ queryKey: eventKeys.detail("e1") }))
    },
  }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2027-06-01T10:00:00Z"))
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("EventSettings", () => {
  it("keeps an edited mode across tabs and hides payments without the module", async () => {
    renderSettings({ ...event, modules: { ...event.modules, payments: false } })
    const user = userEvent.setup()
    await user.click(await screen.findByRole("radio", { name: "Manual" }))
    expect(screen.queryByRole("tab", { name: "Payments" })).not.toBeInTheDocument()
    await user.click(screen.getByRole("tab", { name: "General" }))
    expect(screen.queryByRole("radio", { name: "Manual" })).not.toBeInTheDocument()
    await user.click(screen.getByRole("tab", { name: "Applications" }))
    expect(screen.getByRole("radio", { name: "Manual" })).toBeChecked()
  })

  it("shows a past registration time as a field error before sending any request", async () => {
    renderSettings(event)
    const user = userEvent.setup()
    const date = await screen.findByLabelText(/Launch date/)
    const time = screen.getByLabelText(/Launch time/)
    expect(time).toHaveAttribute("placeholder", "hh:mm")
    expect(time).toHaveValue("")
    await user.type(date, "31/05/2027")
    await user.type(time, "09:00")
    await user.click(screen.getByRole("button", { name: "Schedule launch" }))
    expect(screen.getByText("Enter a time in the future.")).toHaveAttribute("role", "alert")
    expect(date).toHaveAttribute("aria-invalid", "true")
    expect(time).toHaveAttribute("aria-invalid", "true")
    await user.clear(date)
    await user.type(date, "01/06/2099")
    expect(screen.queryByText("Enter a time in the future.")).not.toBeInTheDocument()
    expect(date).toHaveAttribute("aria-invalid", "false")
    expect(time).toHaveAttribute("aria-invalid", "false")
    expect(
      vi.mocked(fetch).mock.calls.every(([input]) => (input as Request).method === "GET"),
    ).toBe(true)
  })

  it("limits the launch date to the days before the nearest upcoming term", async () => {
    const summary = {
      id: "t1",
      name: null,
      paymentDueOn: null,
      roomMode: "SHARED",
      roomCount: 1,
      capacity: 4,
      confirmedCount: 0,
    }
    renderSettings({
      ...event,
      terms: [
        { ...summary, startsOn: "2027-06-01", endsOn: "2027-06-05" },
        { ...summary, id: "t2", startsOn: "2027-06-19", endsOn: "2027-06-25" },
      ],
    })
    const user = userEvent.setup()
    const date = await screen.findByLabelText(/Launch date/)
    const time = screen.getByLabelText(/Launch time/)
    await user.type(date, "19/06/2027")
    await user.type(time, "09:00")
    await user.click(screen.getByRole("button", { name: "Schedule launch" }))
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Choose a day from 1 Jun to 18 Jun 2027. The nearest term starts on 19 Jun 2027.",
    )
    expect(date).toHaveAttribute("aria-invalid", "true")
    expect(time).toHaveAttribute("aria-invalid", "false")

    await user.click(
      within(date.closest("form")!).getByRole("button", { name: /date in the calendar/ }),
    )
    expect(screen.getByText("Nearest term 19–25 Jun 2027")).toBeVisible()
    expect(screen.getByText("18")).toBeEnabled()
    expect(screen.getByText("19")).toBeDisabled()
    expect(screen.getByText("26")).toBeDisabled()
  })

  it("has no upper bound for the launch date of an event without a term", async () => {
    renderSettings(event)
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: /date in the calendar/ }))
    expect(
      screen.getByText("The event has no term yet, so you can choose any day from today."),
    ).toBeVisible()
    expect(screen.getByText("30")).toBeEnabled()

    await user.click(screen.getByRole("button", { name: /^(May|June) \d{4}/ }))
    await user.click(screen.getByRole("button", { name: /^2027/ }))
    for (let block = 0; block < 3; block += 1) {
      await user.click(screen.getByRole("button", { name: "Next 12 years" }))
    }
    expect(screen.getByRole("button", { name: "2060" })).toBeEnabled()
  })

  it("moves the allowed days of an open calendar on at midnight", async () => {
    vi.setSystemTime(new Date("2027-06-01T21:59:00Z"))
    renderSettings(event)
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: /date in the calendar/ }))
    const day = () => within(screen.getByRole("grid")).getByText("1")
    expect(day()).toBeEnabled()
    vi.setSystemTime(new Date("2027-06-01T22:01:00Z"))
    await waitFor(() => expect(day()).toBeDisabled(), { timeout: 2000 })
  })

  it("drops the range error once midnight makes the typed day allowed", async () => {
    vi.setSystemTime(new Date("2027-06-01T21:59:00Z"))
    const summary = {
      name: null,
      paymentDueOn: null,
      roomMode: "SHARED",
      roomCount: 1,
      capacity: 4,
      confirmedCount: 0,
    }
    renderSettings({
      ...event,
      terms: [
        { ...summary, id: "t1", startsOn: "2027-06-02", endsOn: "2027-06-05" },
        { ...summary, id: "t2", startsOn: "2027-06-19", endsOn: "2027-06-25" },
      ],
    })
    const user = userEvent.setup()
    const date = await screen.findByLabelText(/Launch date/)
    await user.type(date, "03/06/2027")
    await user.type(screen.getByLabelText(/Launch time/), "09:00")
    await user.click(screen.getByRole("button", { name: "Schedule launch" }))
    expect(date).toHaveAttribute("aria-invalid", "true")

    vi.setSystemTime(new Date("2027-06-01T22:01:00Z"))
    await waitFor(() => expect(date).toHaveAttribute("aria-invalid", "false"), { timeout: 2000 })
    expect(screen.queryByText(/Choose a day from/)).not.toBeInTheDocument()
  })

  it("drops the server's range error once midnight makes the day allowed", async () => {
    vi.setSystemTime(new Date("2027-06-01T21:59:00Z"))
    let isAdded = false
    const term = {
      id: "t1",
      name: null,
      paymentDueOn: null,
      roomMode: "SHARED",
      roomCount: 1,
      capacity: 4,
      confirmedCount: 0,
      startsOn: "2027-06-02",
      endsOn: "2027-06-05",
    }
    renderSettings(event)
    const read = vi.mocked(fetch).getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const request = input as Request
      if (request.method === "PUT") {
        isAdded = true
        return Response.json(
          { statusCode: 400, code: "REGISTRATION_AFTER_TERM_START", message: "late" },
          { status: 400 },
        )
      }
      return isAdded && request.url.endsWith("/events/e1")
        ? Response.json({ ...event, terms: [term] })
        : read(input, init)
    })
    const user = userEvent.setup()
    const date = await screen.findByLabelText(/Launch date/)
    await user.type(date, "03/06/2027")
    await user.type(screen.getByLabelText(/Launch time/), "09:00")
    await user.click(screen.getByRole("button", { name: "Schedule launch" }))
    expect(await screen.findByText(/Choose a day from/)).toBeVisible()

    vi.setSystemTime(new Date("2027-06-01T22:01:00Z"))
    await waitFor(() => expect(date).toHaveAttribute("aria-invalid", "false"), { timeout: 2000 })
  })

  it("drops the server's range error when the terms first reload after midnight", async () => {
    vi.setSystemTime(new Date("2027-06-01T21:59:00Z"))
    let isAdded = false
    let isDown = false
    const term = {
      id: "t1",
      name: null,
      paymentDueOn: null,
      roomMode: "SHARED",
      roomCount: 1,
      capacity: 4,
      confirmedCount: 0,
      startsOn: "2027-06-02",
      endsOn: "2027-06-05",
    }
    renderSettings(event)
    const read = vi.mocked(fetch).getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const request = input as Request
      if (request.method === "PUT") {
        isAdded = isDown = true
        return Response.json(
          { statusCode: 400, code: "REGISTRATION_AFTER_TERM_START", message: "late" },
          { status: 400 },
        )
      }
      if (!request.url.endsWith("/events/e1")) return read(input, init)
      if (isDown) return new Response("{}", { status: 503 })
      return isAdded ? Response.json({ ...event, terms: [term] }) : read(input, init)
    })
    const user = userEvent.setup()
    const date = await screen.findByLabelText(/Launch date/)
    await user.type(date, "03/06/2027")
    await user.type(screen.getByLabelText(/Launch time/), "09:00")
    await user.click(screen.getByRole("button", { name: "Schedule launch" }))
    const retry = await screen.findByRole("button", { name: "Try again" })
    expect(date).toHaveAttribute("aria-invalid", "true")

    vi.setSystemTime(new Date("2027-06-01T22:01:00Z"))
    isDown = false
    await user.click(retry)
    await waitFor(() => expect(date).toHaveAttribute("aria-invalid", "false"))
  })

  it("keeps settings hidden when access was denied in another event section before an outage", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const detail = eventQueryOptions("e1")
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ ...event, missing: [] }))
      .mockResolvedValueOnce(Response.json({ code: "FORBIDDEN" }, { status: 403 }))
      .mockImplementation(() => Promise.resolve(new Response("{}", { status: 503 })))

    await client.fetchQuery(detail)
    await expect(client.fetchQuery(detail)).rejects.toMatchObject({ response: { status: 403 } })
    await expect(client.fetchQuery(detail)).rejects.toMatchObject({ response: { status: 503 } })

    render(
      <QueryClientProvider client={client}>
        <RouterContextProvider router={router}>
          <EventSettings eventId="e1" />
        </RouterContextProvider>
      </QueryClientProvider>,
    )
    expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible()
    expect(screen.queryByRole("tab", { name: "Payments" })).not.toBeInTheDocument()
  })

  it("shows only the denied access after it is taken away", async () => {
    let isDenied = false
    let isDown = false
    renderSettings(event)
    const read = vi.mocked(fetch).getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if ((input as Request).method === "PUT") {
        isDenied = true
        return Response.json(
          { statusCode: 400, code: "REGISTRATION_AFTER_TERM_START", message: "late" },
          { status: 400 },
        )
      }
      if (isDown) return new Response("{}", { status: 503 })
      return isDenied
        ? Response.json({ statusCode: 403, code: "FORBIDDEN", message: "no" }, { status: 403 })
        : read(input, init)
    })
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText(/Launch date/), "19/06/2099")
    await user.type(screen.getByLabelText(/Launch time/), "09:00")
    await user.click(screen.getByRole("button", { name: "Schedule launch" }))
    expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible()
    expect(screen.queryByRole("tab")).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Launch date/)).not.toBeInTheDocument()

    // An outage after the refusal brings nothing back.
    isDown = true
    await user.click(screen.getByRole("button", { name: "Try again" }))
    expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible()
    expect(screen.queryByRole("tab")).not.toBeInTheDocument()
    isDown = isDenied = false
    await user.click(screen.getByRole("button", { name: "Try again" }))
    expect(await screen.findByRole("tab", { name: "General" })).toBeVisible()
  })

  it("loads the terms again when the server says the launch is too late", async () => {
    let reads = 0
    renderSettings(event)
    const read = vi.mocked(fetch).getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const request = input as Request
      if (request.method === "PUT") {
        return Response.json(
          { statusCode: 400, code: "REGISTRATION_AFTER_TERM_START", message: "late" },
          { status: 400 },
        )
      }
      if (request.url.endsWith("/events/e1")) reads += 1
      return read(input, init)
    })
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText(/Launch date/), "19/06/2099")
    await user.type(screen.getByLabelText(/Launch time/), "09:00")
    const before = reads
    await user.click(screen.getByRole("button", { name: "Schedule launch" }))
    await waitFor(() => expect(reads).toBeGreaterThan(before))
    expect(screen.getByLabelText(/Launch time/)).toHaveAttribute("aria-invalid", "false")
  })

  it("keeps what was typed when the reload after a rejection fails", async () => {
    let isDown = false
    renderSettings(event)
    const read = vi.mocked(fetch).getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if ((input as Request).method === "PUT") {
        isDown = true
        return Response.json(
          { statusCode: 400, code: "REGISTRATION_AFTER_TERM_START", message: "late" },
          { status: 400 },
        )
      }
      return isDown ? new Response("{}", { status: 503 }) : read(input, init)
    })
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText(/Launch date/), "19/06/2099")
    await user.type(screen.getByLabelText(/Launch time/), "09:00")
    await user.click(screen.getByRole("button", { name: "Schedule launch" }))
    expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible()
    expect(screen.getByLabelText(/Launch date/)).toHaveValue("19/06/2099")
  })

  it("takes the launch time from the menu or as typed, and nothing but a time", async () => {
    renderSettings(event)
    const user = userEvent.setup()
    const time = await screen.findByLabelText(/Launch time/)
    const form = within(time.closest("form")!)

    await user.click(form.getByRole("combobox", { name: "Choose a time from the list" }))
    await user.click(await screen.findByRole("option", { name: "14:30" }))
    expect(time).toHaveValue("14:30")

    await user.clear(time)
    await user.type(time, "ab0x8:1-5h9")
    expect(time).toHaveValue("08:15")

    await user.clear(time)
    await user.type(time, "0 8:1 5")
    expect(time).toHaveValue("08:15")
  })

  it("offers both modes with automatic preselected", async () => {
    renderSettings(event)

    expect(await screen.findByRole("radio", { name: "Automatic" })).toBeChecked()
    expect(screen.getByRole("radio", { name: "Manual" })).not.toBeChecked()
    // F8: the radio carries the choice; the card stays white like the new-event wizard step.
    const card = screen.getByRole("radio", { name: "Automatic" }).closest("label")!
    expect(card).toHaveClass("bg-card", "border-input")
    expect(card).not.toHaveClass("bg-accent")
  })

  it("preselects nothing and keeps saving off until a mode is chosen while it is pending (US-560)", async () => {
    renderSettings({ ...event, evaluationModePending: true })
    const user = userEvent.setup()

    expect(await screen.findByRole("radio", { name: "Automatic" })).not.toBeChecked()
    expect(screen.getByRole("radio", { name: "Manual" })).not.toBeChecked()
    expect(screen.getByRole("button", { name: "Save mode" })).toBeDisabled()

    await user.click(screen.getByRole("radio", { name: "Automatic" }))
    expect(screen.getByRole("button", { name: "Save mode" })).toBeEnabled()
  })

  it("discards the local selection without writing to the server", async () => {
    const patches = renderSettings(event)
    const user = userEvent.setup()
    await user.click(await screen.findByRole("radio", { name: "Manual" }))
    const modeCard = screen.getByRole("radio", { name: "Manual" }).closest("form")!
    await user.click(within(modeCard).getByRole("button", { name: "Discard changes" }))
    expect(screen.getByRole("radio", { name: "Automatic" })).toBeChecked()
    expect(patches).toEqual([])
  })

  it("explains each mode in a popover that opens on click and keeps the card free of extra hints", async () => {
    renderSettings(event)
    const user = userEvent.setup()

    await screen.findByRole("radio", { name: "Automatic" })
    expect(screen.queryByText(/Choose the rule/)).not.toBeInTheDocument()
    expect(screen.queryByText(/shown in the event overview/)).not.toBeInTheDocument()
    expect(
      screen.getByText("You can change the mode until the first application is received."),
    ).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Explanation: Automatic" }))
    expect(
      await screen.findByText(/A freed bed goes to the first person on the waitlist\./),
    ).toBeInTheDocument()
    await user.keyboard("{Escape}")

    await user.click(screen.getByRole("button", { name: "Explanation: Manual" }))
    expect(await screen.findByText("You decide on every application.")).toBeInTheDocument()
  })

  it("saves the chosen mode", async () => {
    const patches = renderSettings(event, () => new Response(JSON.stringify(event)))
    const user = userEvent.setup()

    await user.click(await screen.findByRole("radio", { name: "Manual" }))
    await user.click(screen.getByRole("button", { name: "Save mode" }))

    await vi.waitFor(() => expect(patches).toHaveLength(1))
    expect(patches[0]!.url).toContain("/organizer/events/e1/evaluation-mode")
    expect(patches[0]!.body).toEqual({ evaluationMode: "MANUAL" })
    await vi.waitFor(() => expect(notify.success).toHaveBeenCalledWith("Evaluation mode saved."))
  })

  it("shows the translated error when the server says the mode is locked", async () => {
    renderSettings(
      event,
      () =>
        new Response(JSON.stringify({ statusCode: 409, code: "EVALUATION_MODE_LOCKED" }), {
          status: 409,
          headers: { "Content-Type": "application/json" },
        }),
    )
    const user = userEvent.setup()

    await user.click(await screen.findByRole("radio", { name: "Manual" }))
    await user.click(screen.getByRole("button", { name: "Save mode" }))

    expect(await screen.findByText(/already has an application/)).toBeInTheDocument()
  })

  it("explains why a locked mode cannot be changed", async () => {
    renderSettings({ ...event, applicationsOpen: true, evaluationModeLocked: true })

    expect(await screen.findByText("Locked", { exact: true })).toBeVisible()
    expect(
      screen.getByText(
        "The event already has an application, so the mode can no longer be changed.",
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole("radio", { name: "Automatic" })).toBeChecked()
    expect(screen.getByRole("radio", { name: "Automatic" })).toBeDisabled()
    expect(screen.getByRole("radio", { name: "Manual" })).toBeDisabled()
    expect(screen.queryByRole("button", { name: "Save mode" })).not.toBeInTheDocument()
  })

  it("saves a real cancellation day and confirms with a toast", async () => {
    const { writes } = renderCancellation()
    const user = userEvent.setup()

    await user.click(await screen.findByRole("switch", { name: "Turn on approval" }))
    await user.type(screen.getByRole("textbox", { name: "Approve requests from" }), "01/07/2027")
    await user.click(screen.getByRole("button", { name: "Save settings" }))

    await vi.waitFor(() => expect(writes).toEqual([{ cancellationStartsOn: "2027-07-01" }]))
    await vi.waitFor(() =>
      expect(notify.success).toHaveBeenCalledWith(
        "Approval is set.",
        "Term changes and cancellations need approval from 1 Jul 2027.",
      ),
    )
  })

  it("clears a saved date and leaves the immediate-change explanation", async () => {
    const { writes } = renderCancellation("2027-07-01")
    const user = userEvent.setup()

    await user.click(await screen.findByRole("switch", { name: "Turn on approval" }))
    await user.click(screen.getByRole("button", { name: "Save settings" }))

    await vi.waitFor(() => expect(writes).toEqual([{ cancellationStartsOn: null }]))
    await vi.waitFor(() => expect(notify.success).toHaveBeenCalledWith("Approval is off."))
    expect(
      screen.getByText("Term changes and cancellations take effect immediately."),
    ).toBeInTheDocument()
  })

  it("locks the fields while saving so a later edit cannot be lost or resubmit", async () => {
    const { writes, release } = renderCancellation("2027-07-01", true)
    const user = userEvent.setup()
    const input = await screen.findByRole("textbox", { name: "Approve requests from" })
    await user.clear(input)
    await user.type(input, "03/07/2027")
    await user.click(screen.getByRole("button", { name: "Save settings" }))

    await vi.waitFor(() => expect(input).toBeDisabled())
    expect(screen.getByRole("switch", { name: "Turn on approval" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Save settings" })).toBeDisabled()

    release()
    await vi.waitFor(() => expect(writes).toEqual([{ cancellationStartsOn: "2027-07-03" }]))
    await vi.waitFor(() => expect(input).toBeEnabled())
    expect(input).toHaveValue("03/07/2027")
  })

  it("judges the day at submit, not by the last render, when Prague midnight passes", async () => {
    const { writes } = renderCancellation("2027-07-01")
    const user = userEvent.setup()
    const input = await screen.findByRole("textbox", { name: "Approve requests from" })
    await user.clear(input)
    await user.type(input, "01/06/2027")
    expect(screen.getByRole("button", { name: "Save settings" })).toBeInTheDocument()

    vi.setSystemTime(new Date("2027-06-01T22:30:00Z")) // 2 Jun 00:30 in Prague
    await user.click(screen.getByRole("button", { name: "Save settings" }))

    expect(screen.getByText("The approval start date must not be in the past.")).toBeInTheDocument()
    expect(writes).toEqual([])
  })

  it("rejects an impossible day before calling the API", async () => {
    const { writes } = renderCancellation()
    const user = userEvent.setup()

    await user.click(await screen.findByRole("switch", { name: "Turn on approval" }))
    await user.type(screen.getByRole("textbox", { name: "Approve requests from" }), "31/02/2027")
    await user.click(screen.getByRole("button", { name: "Save settings" }))

    expect(screen.getByText("Enter a valid calendar date.")).toBeInTheDocument()
    expect(writes).toEqual([])
  })

  it("rejects a new cancellation day in the past before calling the API", async () => {
    const { writes } = renderCancellation()
    const user = userEvent.setup()

    await user.click(await screen.findByRole("switch", { name: "Turn on approval" }))
    await user.type(screen.getByRole("textbox", { name: "Approve requests from" }), "01/01/2020")
    await user.click(screen.getByRole("button", { name: "Save settings" }))

    expect(screen.getByText("The approval start date must not be in the past.")).toBeInTheDocument()
    expect(writes).toEqual([])
  })

  it("rejects changing a saved day to another day in the past", async () => {
    const { writes } = renderCancellation("2027-07-01")
    const user = userEvent.setup()

    const input = await screen.findByRole("textbox", { name: "Approve requests from" })
    await user.clear(input)
    await user.type(input, "01/01/2020")
    await user.click(screen.getByRole("button", { name: "Save settings" }))

    expect(screen.getByText("The approval start date must not be in the past.")).toBeInTheDocument()
    expect(writes).toEqual([])
  })

  it("keeps a saved day that has already passed valid without offering Save", async () => {
    const { writes } = renderCancellation("2020-01-01")

    expect(await screen.findByRole("textbox", { name: "Approve requests from" })).toHaveValue(
      "01/01/2020",
    )
    expect(notify.success).not.toHaveBeenCalled()
    expect(screen.queryByRole("button", { name: "Save settings" })).not.toBeInTheDocument()
    expect(
      screen.queryByText("The approval start date must not be in the past."),
    ).not.toBeInTheDocument()
    expect(writes).toEqual([])
  })

  it("offers Save only while the form differs from the stored state", async () => {
    renderCancellation()
    const user = userEvent.setup()
    const save = () => screen.queryByRole("button", { name: "Save settings" })

    const checkbox = await screen.findByRole("switch", { name: "Turn on approval" })
    expect(checkbox).not.toBeChecked()
    expect(save()).not.toBeInTheDocument()

    await user.click(checkbox)
    expect(save()).toBeInTheDocument()
    expect(screen.getByRole("textbox", { name: "Approve requests from" })).toBeVisible()

    await user.click(checkbox)
    expect(save()).not.toBeInTheDocument()
  })

  it("offers Save after a saved date is changed or switched off, and hides it again when restored", async () => {
    renderCancellation("2027-07-01")
    const user = userEvent.setup()
    const save = () => screen.queryByRole("button", { name: "Save settings" })

    const checkbox = await screen.findByRole("switch", { name: "Turn on approval" })
    expect(checkbox).toBeChecked()
    expect(save()).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument()

    const input = screen.getByRole("textbox", { name: "Approve requests from" })
    await user.clear(input)
    await user.type(input, "02/07/2027")
    expect(save()).toBeInTheDocument()
    await user.clear(input)
    await user.type(input, "01/07/2027")
    expect(save()).not.toBeInTheDocument()

    await user.click(checkbox)
    expect(save()).toBeInTheDocument()
  })

  it("follows server refetches in an untouched form without offering stale writes", async () => {
    const { writes, refetch } = renderCancellation()
    const checkbox = await screen.findByRole("switch", { name: "Turn on approval" })

    await refetch("2027-07-01")
    await waitFor(() => expect(checkbox).toBeChecked())
    expect(screen.getByRole("textbox", { name: "Approve requests from" })).toHaveValue("01/07/2027")
    expect(screen.queryByRole("button", { name: "Save settings" })).not.toBeInTheDocument()

    await refetch("2027-07-02")
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Approve requests from" })).toHaveValue(
        "02/07/2027",
      ),
    )
    await refetch(null)
    await waitFor(() => expect(checkbox).not.toBeChecked())
    expect(screen.queryByRole("textbox", { name: "Approve requests from" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Save settings" })).not.toBeInTheDocument()
    expect(writes).toEqual([])
  })

  it("preserves a user's edited date across a server refetch", async () => {
    const { writes, refetch } = renderCancellation("2027-07-01")
    const user = userEvent.setup()
    const input = await screen.findByRole("textbox", { name: "Approve requests from" })
    await user.clear(input)
    await user.type(input, "03/07/2027")

    await refetch("2027-07-02")
    expect(input).toHaveValue("03/07/2027")
    await user.click(screen.getByRole("button", { name: "Save settings" }))
    await vi.waitFor(() => expect(writes).toEqual([{ cancellationStartsOn: "2027-07-03" }]))
    await vi.waitFor(() =>
      expect(screen.queryByRole("button", { name: "Save settings" })).not.toBeInTheDocument(),
    )
    await refetch(null)
    await waitFor(() =>
      expect(screen.getByRole("switch", { name: "Turn on approval" })).not.toBeChecked(),
    )
  })

  it("preserves a user's switch-off across a server refetch", async () => {
    const { writes, refetch } = renderCancellation("2027-07-01")
    const user = userEvent.setup()
    await user.click(await screen.findByRole("switch", { name: "Turn on approval" }))
    await refetch("2027-07-02")

    expect(screen.getByRole("switch", { name: "Turn on approval" })).not.toBeChecked()
    await user.click(screen.getByRole("button", { name: "Save settings" }))
    await vi.waitFor(() => expect(writes).toEqual([{ cancellationStartsOn: null }]))
  })

  it("follows refetches again after the user undoes their edit", async () => {
    const { refetch } = renderCancellation()
    const user = userEvent.setup()
    const checkbox = await screen.findByRole("switch", { name: "Turn on approval" })
    await user.click(checkbox)
    await user.click(checkbox)
    await refetch("2027-07-01")

    await waitFor(() => expect(checkbox).toBeChecked())
    expect(screen.queryByRole("button", { name: "Save settings" })).not.toBeInTheDocument()
  })
})

describe("Registration pause", () => {
  function renderRegistration({
    isPaused = false,
    isOverview = false,
    hasEveryTermStarted = false,
  } = {}) {
    const pausedAt = "2027-06-14T08:30:00.000Z"
    let current = {
      ...event,
      applicationsOpen: !hasEveryTermStarted,
      allTermsStarted: hasEveryTermStarted,
      missing: [],
      registrationLaunchedAt: "2027-06-01T07:00:00.000Z",
      registrationPaused: isPaused,
      registrationPausedAt: isPaused ? pausedAt : null,
      registrationPausedByName: isPaused ? "Eva Malá" : null,
      registrationPauseNote: isPaused ? "Cabin unavailable" : null,
    }
    const writes: RegistrationPauseAction[] = []
    vi.spyOn(globalThis, "fetch").mockImplementation(async (request) => {
      if (!(request instanceof Request)) throw new Error("Expected a request")
      if (request.method === "PUT" && request.url.endsWith("/events/e1/registration-pause")) {
        const action = (await request.json()) as RegistrationPauseAction
        writes.push(action)
        current = {
          ...current,
          registrationPaused: action.isPaused,
          registrationPausedAt: action.isPaused ? pausedAt : null,
          registrationPausedByName: action.isPaused ? "Eva Malá" : null,
          registrationPauseNote: action.isPaused ? (action.note ?? null) : null,
        }
        return new Response(null, { status: 204 })
      }
      return Response.json(request.url.endsWith("/terms") ? [] : current)
    })
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <RouterContextProvider router={router}>
          {isOverview ? (
            <EventSetup eventId="e1" />
          ) : (
            <EventSettings
              eventId="e1"
              shouldShowApplications
            />
          )}
        </RouterContextProvider>
      </QueryClientProvider>,
    )
    return writes
  }

  it("explains only the effect on new applications before pausing", async () => {
    renderRegistration()
    await userEvent.click(await screen.findByRole("button", { name: "Pause registration" }))
    expect(screen.getByRole("dialog", { name: "Pause registration?" })).toHaveAccessibleDescription(
      "New applications cannot be submitted, even if someone is already filling one out.",
    )
  })

  it("only lets organizers pause after registration launches", async () => {
    renderSettings(event)
    expect(
      await screen.findByRole("heading", { name: "Registration launch", level: 3 }),
    ).toBeVisible()
    expect(screen.queryByRole("button", { name: "Pause registration" })).not.toBeInTheDocument()
  })

  it.each([true, false])(
    "shows closed after the last start even if paused=%s",
    async (isPaused) => {
      renderRegistration({ isPaused, hasEveryTermStarted: true })
      expect(await screen.findByText("Registration closed")).toBeVisible()
      expect(screen.queryByText("Paused")).not.toBeInTheDocument()
      expect(screen.queryByText("Cabin unavailable")).not.toBeInTheDocument()
      expect(
        screen.queryByRole("button", { name: /Pause registration|Resume registration/ }),
      ).toBeNull()
    },
  )

  it("pauses with a private note and resumes directly from settings", async () => {
    const writes = renderRegistration()
    const user = userEvent.setup()
    const pause = { name: "Pause registration" }
    await user.click(await screen.findByRole("button", pause))
    let dialog = screen.getByRole("dialog", { name: "Pause registration?" })
    await user.type(within(dialog).getByRole("textbox", { name: "Internal note" }), "Draft")
    await user.click(within(dialog).getByRole("button", { name: "Back" }))
    expect(writes).toEqual([])

    await user.click(screen.getByRole("button", pause))
    dialog = screen.getByRole("dialog", { name: "Pause registration?" })
    const note = within(dialog).getByRole("textbox", { name: "Internal note" })
    expect(note).toHaveValue("")
    await user.type(note, "  Cabin unavailable  ")
    await user.click(within(dialog).getByRole("button", pause))

    const resume = await screen.findByRole("button", { name: "Resume registration" })
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(screen.getByText("Paused")).toBeInTheDocument()
    expect(screen.getByText(/10:30 · Eva Malá/)).toBeInTheDocument()
    expect(screen.getByText("Cabin unavailable")).toBeInTheDocument()
    expect(notify.success).toHaveBeenCalledWith("Registration has been paused.")
    expect(writes).toEqual([{ isPaused: true, note: "Cabin unavailable" }])

    await user.click(resume)

    expect(await screen.findByRole("button", pause)).toBeInTheDocument()
    expect(screen.queryByText("Cabin unavailable")).not.toBeInTheDocument()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(notify.success).toHaveBeenCalledWith("Registration has resumed.")
    expect(writes).toEqual([{ isPaused: true, note: "Cabin unavailable" }, { isPaused: false }])
  })

  it("keeps the share link and lets organizers resume from the overview", async () => {
    const writes = renderRegistration({ isPaused: true, isOverview: true })
    const user = userEvent.setup()
    expect(await screen.findByText("Registration is paused")).toBeInTheDocument()
    expect(screen.getByText("Internal note: Cabin unavailable")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Application link" })).toBeVisible()
    expect(screen.getByRole("button", { name: "Copy link" })).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Resume registration" }))

    await waitFor(() =>
      expect(screen.queryByText("Registration is paused")).not.toBeInTheDocument(),
    )
    expect(writes).toEqual([{ isPaused: false }])
    expect(screen.getByRole("button", { name: "Copy link" })).toBeInTheDocument()
  })
})
