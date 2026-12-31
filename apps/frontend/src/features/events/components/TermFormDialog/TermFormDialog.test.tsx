import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, it, vi } from "vitest"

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
  waitlistedCount: 1,
  toEvaluateCount: 0,
  cancelledAt: null,
  cancelReason: null,
}

afterEach(() => {
  onlineManager.setOnline(true)
  vi.restoreAllMocks()
})

it("keeps the term editor open while saving and allows closing after an offline failure", async () => {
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
