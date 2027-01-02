import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { eventKeys } from "@/lib/queryKeys"

import type { EventTerm } from "@/features/events/api/terms"

import { TermFormDialog } from "./TermFormDialog"

const term: EventTerm = {
  id: "t1",
  eventId: "e1",
  name: "First week",
  startsOn: "2027-08-02",
  endsOn: "2027-08-08",
  priceCzk: 6900,
  roomMode: "GENDERED",
  roomCount: 2,
  capacity: 60,
  confirmedCount: 18,
  teamCount: 0,
  waitlistedCount: 1,
  toEvaluateCount: 0,
  cancelledAt: null,
  cancelReason: null,
}

const termSummary = {
  id: "t1",
  name: null,
  paymentDueOn: null,
  roomMode: "SHARED",
  roomCount: 1,
  capacity: 4,
  confirmedCount: 0,
}
const eventDetail = {
  id: "e1",
  organizationId: "o1",
  organizationName: "Camp",
  organizationContactEmail: null,
  name: "Camp",
  description: null,
  location: null,
  contactEmail: null,
  contactPhone: null,
  publishedInCatalog: false,
  photoFileName: null,
  publicToken: "tok",
  createdAt: "2027-01-01T10:00:00.000Z",
  isFree: false,
  termCount: 1,
  startsOn: "2027-07-17",
  endsOn: "2027-07-20",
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
  missing: [],
}

afterEach(() => {
  vi.useRealTimers()
  onlineManager.setOnline(true)
  vi.restoreAllMocks()
})

it("keeps the term editor open while saving and allows closing after an offline failure", async () => {
  // Before the term begins: a begun one makes the editor load the event.
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2027-06-01T12:00:00Z"))
  const user = userEvent.setup()
  const { promise, reject } = Promise.withResolvers<Response>()
  const fetchMock = vi.spyOn(globalThis, "fetch").mockReturnValue(promise)
  const onClose = vi.fn()
  const onCancelTerm = vi.fn()

  render(
    <QueryClientProvider client={new QueryClient()}>
      <TermFormDialog
        eventId="e1"
        term={term}
        onClose={onClose}
        onSaved={vi.fn()}
        onCancelTerm={onCancelTerm}
      />
    </QueryClientProvider>,
  )

  const name = screen.getByRole("textbox", { name: "Term name" })
  await user.type(name, " updated")
  onlineManager.setOnline(false)
  await user.click(screen.getByRole("button", { name: "Save changes" }))
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

  const close = screen.getByRole("button", { name: "Close" })
  const cancel = screen.getByRole("button", { name: "Cancel" })
  const cancelTerm = screen.getByRole("button", { name: "Cancel term" })
  expect(close).toBeDisabled()
  expect(cancel).toBeDisabled()
  expect(cancelTerm).toBeDisabled()
  await user.click(document.querySelector("[data-slot=dialog-overlay]")!)
  await user.keyboard("{Escape}")
  expect(onClose).not.toHaveBeenCalled()
  expect(onCancelTerm).not.toHaveBeenCalled()

  reject(new TypeError("Failed to fetch"))
  expect(await screen.findByRole("alert")).toHaveTextContent("Your device is offline.")
  expect(name).toHaveValue("First week updated")
  expect(close).toBeEnabled()
  expect(cancel).toBeEnabled()
  expect(cancelTerm).toBeEnabled()
  await user.keyboard("{Escape}")
  expect(onClose).toHaveBeenCalledOnce()
})

it("warns before saving changed term dates and hides the warning when reverted", async () => {
  // Before the term begins: a begun one makes the editor load the event.
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2027-06-01T12:00:00Z"))
  const user = userEvent.setup()
  const fetchMock = vi.spyOn(globalThis, "fetch")

  render(
    <QueryClientProvider client={new QueryClient()}>
      <TermFormDialog
        eventId="e1"
        term={term}
        onClose={vi.fn()}
        onSaved={vi.fn()}
        onCancelTerm={vi.fn()}
      />
    </QueryClientProvider>,
  )

  const warning =
    "Saving the change will delete any arrivals and departures outside the new term dates."
  const start = screen.getByRole("textbox", { name: /start/i })
  expect(screen.queryByText(warning)).not.toBeInTheDocument()
  await user.clear(start)
  await user.type(start, "04/08/2027")
  expect(screen.getByRole("alert")).toHaveTextContent(warning)
  expect(fetchMock).not.toHaveBeenCalled()
  await user.clear(start)
  await user.type(start, "02/08/2027")
  expect(screen.queryByText(warning)).not.toBeInTheDocument()
})

it("forces a new launch time in a second step when the new term begins before it", async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2027-06-14T10:00:00Z"))
  const user = userEvent.setup()
  const posted: unknown[] = []
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    if (request.method === "POST") posted.push(await request.clone().json())
    return new Response("{}", { status: 500 })
  })
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
  })
  client.setQueryData(eventKeys.detail("e1"), {
    scheduledRegistrationAt: "2027-06-28T07:00:00.000Z",
    registrationLaunchedAt: null,
    terms: [],
  })
  render(
    <QueryClientProvider client={client}>
      <TermFormDialog
        eventId="e1"
        term={null}
        onClose={vi.fn()}
        onSaved={vi.fn()}
        onCancelTerm={vi.fn()}
      />
    </QueryClientProvider>,
  )

  await user.type(screen.getByRole("textbox", { name: /start date/i }), "26/06/2027")
  await user.type(screen.getByRole("textbox", { name: /end date/i }), "02/07/2027")
  await user.type(screen.getByRole("spinbutton", { name: /price/i }), "5200")
  await user.click(screen.getByRole("button", { name: "Continue" }))

  expect(await screen.findByText("Change the registration launch date")).toBeVisible()
  expect(screen.getByText("New term 26 Jun – 2 Jul 2027")).toBeVisible()
  expect(screen.getByText("26")).toBeDisabled()
  const add = screen.getByRole("button", { name: "Add term" })
  expect(add).toBeDisabled()
  await user.click(screen.getByText("21"))
  await user.click(add)
  await waitFor(() =>
    expect(posted).toEqual([expect.objectContaining({ registrationAt: "2027-06-21T09:00" })]),
  )
  vi.useRealTimers()
})

function renderLaunchDialog({
  edited = null,
  scheduled = "2027-06-28T07:00:00.000Z",
  isPaymentDateFixed = false,
  respond = () => new Response("{}", { status: 500 }),
  onSaved = vi.fn(),
}: {
  edited?: EventTerm | null
  scheduled?: string | null
  isPaymentDateFixed?: boolean
  respond?: (request: Request) => Response | Promise<Response>
  onSaved?: () => void
} = {}) {
  vi.spyOn(globalThis, "fetch").mockImplementation((input) =>
    Promise.resolve(respond(input as Request)),
  )
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
  })
  const detail = (scheduledRegistrationAt: string | null, terms: unknown[] = []) => ({
    scheduledRegistrationAt,
    registrationLaunchedAt: null,
    terms,
  })
  client.setQueryData(eventKeys.detail("e1"), detail(scheduled))
  render(
    <QueryClientProvider client={client}>
      <TermFormDialog
        eventId="e1"
        term={edited}
        isPaymentDateFixed={isPaymentDateFixed}
        onClose={vi.fn()}
        onSaved={onSaved}
        onCancelTerm={vi.fn()}
      />
    </QueryClientProvider>,
  )
  return {
    user: userEvent.setup(),
    load: (next: string | null, terms?: unknown[]) =>
      act(() => {
        client.setQueryData(eventKeys.detail("e1"), detail(next, terms))
      }),
  }
}

async function typeDate(user: ReturnType<typeof userEvent.setup>, field: RegExp, value: string) {
  const input = screen.getByRole("textbox", { name: field })
  await user.clear(input)
  await user.type(input, value)
}

async function fillNewTerm(user: ReturnType<typeof userEvent.setup>) {
  await typeDate(user, /start date/i, "26/06/2027")
  await typeDate(user, /end date/i, "02/07/2027")
  await user.type(screen.getByRole("spinbutton", { name: /price/i }), "5200")
}

const launchTitle = "Change the registration launch date"
const rejection = (code: string) =>
  Response.json({ statusCode: 400, code, message: code }, { status: 400 })

describe("new launch time step", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2027-06-01T12:00:00Z"))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("is asked for when a term that has begun moves back to the future", async () => {
    const begun = { ...term, startsOn: "2027-05-01", endsOn: "2027-05-08" }
    const { user } = renderLaunchDialog({ edited: begun })
    await typeDate(user, /end date/i, "02/07/2027")
    await typeDate(user, /start date/i, "26/06/2027")
    await user.click(screen.getByRole("button", { name: "Continue" }))
    expect(screen.getByText(launchTitle)).toBeVisible()
  })

  it("compares with the current start after somebody else moved the term", async () => {
    const edited = { ...term, startsOn: "2027-07-12", endsOn: "2027-07-20" }
    const current = {
      scheduledRegistrationAt: "2027-07-16T07:00:00.000Z",
      registrationLaunchedAt: null,
    }
    const { user } = renderLaunchDialog({
      edited,
      scheduled: null,
      respond: (request) =>
        request.method === "PATCH"
          ? rejection("REGISTRATION_AFTER_TERM_START")
          : Response.json({
              ...eventDetail,
              ...current,
              terms: [{ ...termSummary, startsOn: "2027-07-17", endsOn: "2027-07-20" }],
            }),
    })
    await typeDate(user, /start date/i, "15/07/2027")
    await user.click(screen.getByRole("button", { name: "Save changes" }))
    await user.click(await screen.findByRole("button", { name: "Continue" }))
    expect(screen.getByText(launchTitle)).toBeVisible()
  })

  it("does not skip back to the step that a reload took away", async () => {
    const { user, load } = renderLaunchDialog()
    await fillNewTerm(user)
    await user.click(screen.getByRole("button", { name: "Continue" }))
    await user.click(screen.getByText("18"))
    load("2027-06-21T07:00:00.000Z")
    await waitFor(() => expect(screen.queryByText(launchTitle)).not.toBeInTheDocument())
    await typeDate(user, /start date/i, "20/06/2027")
    expect(screen.queryByText(launchTitle)).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Continue" })).toBeVisible()
  })

  it("opens a new term's empty due calendar on the month of the term", async () => {
    const { user } = renderLaunchDialog({ isPaymentDateFixed: true })
    await user.click(screen.getByRole("button", { name: /Term dates/ }))
    await user.click(screen.getByRole("button", { name: "Next month" }))
    const calendar = within(screen.getByRole("grid"))
    await user.click(calendar.getByText("1"))
    await user.click(calendar.getByText("5"))
    await user.click(screen.getByRole("button", { name: "Choose a date in the calendar" }))
    expect(screen.getByRole("button", { name: "July 2027" })).toBeVisible()
    expect(within(screen.getByRole("grid")).getByText("1")).toBeDisabled()
  })

  it("returns to the payment date that passed over midnight", async () => {
    vi.setSystemTime(new Date("2027-06-01T21:59:00Z"))
    const bodies: unknown[] = []
    const { user } = renderLaunchDialog({
      isPaymentDateFixed: true,
      respond: async (request) => {
        bodies.push(await request.json())
        return new Response("{}", { status: 500 })
      },
    })
    await user.click(screen.getByRole("button", { name: /Term dates/ }))
    const calendar = within(await screen.findByRole("grid"))
    await user.click(calendar.getByText("10"))
    await user.click(calendar.getByText("14"))
    await user.type(screen.getByLabelText("Term price (CZK) *"), "5200")
    await user.type(screen.getByLabelText("Payment due date *"), "01/06/2027")
    await user.click(screen.getByRole("button", { name: "Continue" }))
    vi.setSystemTime(new Date("2027-06-01T22:01:00Z"))
    await user.click(screen.getByText("5"))
    await user.click(screen.getByRole("button", { name: "Add term" }))
    const due = await screen.findByLabelText("Payment due date *")
    expect(due).toHaveAttribute("aria-invalid", "true")

    // The term moves behind the schedule: the day picked before must not go with it.
    await user.click(screen.getByRole("button", { name: /Term dates/ }))
    const moved = within(await screen.findByRole("grid"))
    await user.click(moved.getByText("29"))
    await user.click(moved.getByText("30"))
    await user.clear(due)
    await user.type(due, "03/06/2027")
    await user.click(screen.getByRole("button", { name: "Add term" }))
    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toMatchObject({ startsOn: "2027-06-29", endsOn: "2027-06-30" })
    expect(bodies[0]).not.toHaveProperty("registrationAt")
    expect(bodies[0]).not.toHaveProperty("previousRegistrationAt")
  })

  it.each([
    ["REGISTRATION_INVALID_TIME", "Enter a valid date and time in the Prague time zone."],
    ["REGISTRATION_TIME_IN_PAST", "Enter a time in the future."],
  ])("stays open with the chosen day on %s", async (code, message) => {
    const { user } = renderLaunchDialog({ respond: () => rejection(code) })
    await fillNewTerm(user)
    await user.click(screen.getByRole("button", { name: "Continue" }))
    await user.click(screen.getByText("18"))
    await user.click(screen.getByRole("button", { name: "Add term" }))
    expect(await screen.findByText(message)).toBeVisible()
    await waitFor(() => expect(screen.getByRole("button", { name: "Add term" })).toBeEnabled())
    expect(screen.getByText(launchTitle)).toBeVisible()
    const time = screen.getByLabelText(/Launch time/)
    expect(time).toHaveAttribute("aria-invalid", "true")
    expect(time).toHaveAccessibleDescription(new RegExp(message))
    expect(screen.getAllByText(message)).toHaveLength(1)
  })

  it("drops the step once the new term has begun over midnight", async () => {
    vi.setSystemTime(new Date("2027-06-25T21:59:00Z"))
    const { user } = renderLaunchDialog()
    await fillNewTerm(user)
    await user.click(screen.getByRole("button", { name: "Continue" }))
    expect(screen.getByText(launchTitle)).toBeVisible()
    vi.setSystemTime(new Date("2027-06-25T22:01:00Z"))
    await waitFor(() => expect(screen.queryByText(launchTitle)).not.toBeInTheDocument(), {
      timeout: 2000,
    })
    expect(screen.getByRole("button", { name: "Add term" })).toBeEnabled()
  })

  it("keeps the write when the field it disables loses focus", async () => {
    let answer: (response: Response) => void = () => undefined
    const { user } = renderLaunchDialog({
      respond: () => new Promise<Response>((resolve) => (answer = resolve)),
    })
    await fillNewTerm(user)
    await user.click(screen.getByRole("button", { name: "Continue" }))
    await user.click(screen.getByText("18"))
    const time = screen.getByLabelText(/Launch time/)
    await user.clear(time)
    await user.type(time, "0830{Enter}")
    await waitFor(() => expect(time).toBeDisabled())
    // Chromium blurs a field that gets disabled; jsdom does not.
    fireEvent.blur(time)
    expect(time).toBeDisabled()

    answer(rejection("REGISTRATION_TIME_IN_PAST"))
    expect(await screen.findByText("Enter a time in the future.")).toBeVisible()
  })

  it("asks for a new day once the chosen one is over", async () => {
    vi.setSystemTime(new Date("2027-06-18T21:59:00Z"))
    const { user } = renderLaunchDialog()
    await fillNewTerm(user)
    await user.click(screen.getByRole("button", { name: "Continue" }))
    await user.click(screen.getByText("18"))
    vi.setSystemTime(new Date("2027-06-18T22:01:00Z"))
    expect(
      await screen.findByText(/launch day has passed. Choose/, {}, { timeout: 2000 }),
    ).toBeVisible()
    expect(screen.getByLabelText(/Launch time/)).toHaveAttribute("aria-invalid", "false")
    expect(screen.getByRole("button", { name: "Add term" })).toBeDisabled()

    await user.click(screen.getByText("20"))
    expect(screen.queryByText(/launch day has passed/)).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Add term" })).toBeEnabled()
  })

  it("does not send a day that passed together with the step", async () => {
    const bodies: unknown[] = []
    vi.setSystemTime(new Date("2027-06-25T21:50:00Z"))
    const { user } = renderLaunchDialog({
      respond: async (request) => {
        bodies.push(await request.json())
        return new Response("{}", { status: 500 })
      },
    })
    await fillNewTerm(user)
    await user.click(screen.getByRole("button", { name: "Continue" }))
    await user.click(within(screen.getByRole("grid")).getByText("25"))
    vi.setSystemTime(new Date("2027-06-25T22:01:00Z"))
    expect(
      await screen.findByText(/The scheduled launch will not change/, {}, { timeout: 2000 }),
    ).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Add term" }))
    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).not.toHaveProperty("registrationAt")
    expect(bodies[0]).not.toHaveProperty("previousRegistrationAt")
  })

  it("stops offering to save a due date picked before midnight", async () => {
    vi.setSystemTime(new Date("2027-06-01T21:59:00Z"))
    const { user } = renderLaunchDialog({
      edited: { ...term, paymentDueOn: null },
      scheduled: null,
      isPaymentDateFixed: true,
    })
    await user.click(screen.getByRole("button", { name: /Term dates/ }))
    const range = within(await screen.findByRole("grid"))
    await user.click(range.getByText("10"))
    await user.click(range.getByText("14"))
    await user.click(screen.getByRole("button", { name: "Continue" }))
    const previous = screen.getByRole("button", { name: "Previous month" })
    await user.click(previous)
    await user.click(previous)
    await user.click(within(screen.getByRole("grid")).getByText("1"))
    const save = screen.getByRole("button", { name: "Save changes" })
    expect(save).toBeEnabled()
    vi.setSystemTime(new Date("2027-06-01T22:01:00Z"))
    await waitFor(() => expect(save).toBeDisabled(), { timeout: 2000 })
  })

  it("marks only the date when the chosen day is no longer allowed", async () => {
    const { user, load } = renderLaunchDialog()
    await fillNewTerm(user)
    await user.click(screen.getByRole("button", { name: "Continue" }))
    await user.click(screen.getByText("18"))
    load("2027-06-28T07:00:00.000Z", [
      { ...termSummary, id: "t2", startsOn: "2027-06-10", endsOn: "2027-06-12" },
    ])
    await user.click(screen.getByRole("button", { name: "Add term" }))
    expect(screen.getByLabelText(/Launch time/)).toHaveAttribute("aria-invalid", "false")
  })

  /** A term from 12 Jul in fixed-date mode, its launch scheduled for the day before. */
  const fixedTerm = {
    ...term,
    startsOn: "2027-07-12",
    endsOn: "2027-07-18",
    paymentDueOn: "2027-07-11",
  }
  const scheduledBeforeIt = "2027-07-11T07:00:00.000Z"
  /** Fixed-date mode has no date inputs: the period is picked in the calendar. */
  async function pickPeriod(user: ReturnType<typeof userEvent.setup>, from: string, to: string) {
    await user.click(screen.getByRole("button", { name: /Term dates/ }))
    const calendar = within(await screen.findByRole("grid"))
    await user.click(calendar.getByText(from))
    await user.click(calendar.getByText(to))
  }
  const pickDue = (user: ReturnType<typeof userEvent.setup>, day: string) =>
    user.click(within(screen.getByRole("grid")).getByText(day))

  it("takes the back promise away once the new launch time is required again", async () => {
    vi.setSystemTime(new Date("2027-06-25T21:50:00Z"))
    const { user } = renderLaunchDialog()
    await fillNewTerm(user)
    await user.click(screen.getByRole("button", { name: "Continue" }))
    await user.click(within(screen.getByRole("grid")).getByText("25"))
    vi.setSystemTime(new Date("2027-06-25T22:01:00Z"))
    const promise = /The scheduled launch will not change/
    expect(await screen.findByText(promise, {}, { timeout: 2000 })).toBeVisible()
    await typeDate(user, /start date/i, "27/06/2027")
    expect(screen.queryByText(promise)).not.toBeInTheDocument()
  })

  it("judges the payment date by the term as somebody else has changed it", async () => {
    const current = {
      ...termSummary,
      startsOn: "2027-07-12",
      endsOn: "2027-07-18",
      paymentDueOn: "2027-07-11",
    }
    const bodies: unknown[] = []
    const { user } = renderLaunchDialog({
      edited: { ...fixedTerm, paymentDueOn: "2027-07-08" },
      scheduled: scheduledBeforeIt,
      isPaymentDateFixed: true,
      respond: async (request) => {
        if (request.method === "PATCH") {
          bodies.push(await request.json())
          return bodies.length === 1
            ? rejection("PAYMENT_DATES_REQUIRED")
            : Response.json(fixedTerm)
        }
        return Response.json({
          ...eventDetail,
          isPaymentDateFixed: true,
          scheduledRegistrationAt: scheduledBeforeIt,
          terms: [bodies.length ? current : { ...current, paymentDueOn: "2027-07-08" }],
        })
      },
    })
    await pickPeriod(user, "10", "14")
    await user.click(screen.getByRole("button", { name: "Continue" }))
    await user.click(screen.getByText("9"))
    await user.click(screen.getByRole("button", { name: "Save changes" }))
    expect(await screen.findByText("Choose a new payment due date")).toBeVisible()

    await user.click(screen.getByRole("button", { name: "Back" }))
    await pickPeriod(user, "13", "16")
    await user.click(screen.getByRole("button", { name: "Save changes" }))
    await waitFor(() => expect(bodies).toHaveLength(2))
    expect(bodies[1]).toMatchObject({ startsOn: "2027-07-13", endsOn: "2027-07-16" })
    expect(bodies[1]).not.toHaveProperty("registrationAt")
    expect(bodies[1]).not.toHaveProperty("previousRegistrationAt")
  })

  it("drops a picked due date that the next period no longer allows", async () => {
    const { user } = renderLaunchDialog({
      edited: fixedTerm,
      scheduled: null,
      isPaymentDateFixed: true,
    })
    await pickPeriod(user, "10", "14")
    await user.click(screen.getByRole("button", { name: "Continue" }))
    const reason = screen.getByText("Choose a new payment due date").closest('[role="alert"]')
    expect(reason).toHaveTextContent(/previous due date/)
    expect(screen.getByText(/Saving the change will delete any arrivals/)).toBeVisible()
    await pickDue(user, "9")
    expect(document.querySelector('[aria-selected="true"]')).not.toBeNull()
    await user.click(screen.getByRole("button", { name: "Back" }))
    await pickPeriod(user, "8", "14")
    await user.click(screen.getByRole("button", { name: "Continue" }))
    expect(document.querySelector('[aria-selected="true"]')).toBeNull()
  })

  it("goes back only one step on a double click", async () => {
    const { user } = renderLaunchDialog({
      edited: fixedTerm,
      scheduled: scheduledBeforeIt,
      isPaymentDateFixed: true,
    })
    await pickPeriod(user, "10", "14")
    await user.click(screen.getByRole("button", { name: "Continue" }))
    await pickDue(user, "7")
    await user.click(screen.getByRole("button", { name: "Continue" }))
    expect(screen.getByText(launchTitle)).toBeVisible()
    await user.dblClick(screen.getByRole("button", { name: "Back" }))
    expect(screen.getByText("Choose a new payment due date")).toBeVisible()
  })

  it("drops the time error together with the step it belongs to", async () => {
    const message = "Enter a time in the future."
    const { user } = renderLaunchDialog({
      respond: () => rejection("REGISTRATION_TIME_IN_PAST"),
    })
    await fillNewTerm(user)
    await user.click(screen.getByRole("button", { name: "Continue" }))
    await user.click(screen.getByText("18"))
    await user.click(screen.getByRole("button", { name: "Add term" }))
    expect(await screen.findByText(message)).toBeVisible()
    vi.setSystemTime(new Date("2027-06-25T22:01:00Z"))
    await waitFor(() => expect(screen.queryByText(launchTitle)).not.toBeInTheDocument(), {
      timeout: 2000,
    })
    expect(screen.queryByText(message)).not.toBeInTheDocument()
  })
})
