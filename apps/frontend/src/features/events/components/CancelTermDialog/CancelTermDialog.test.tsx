import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { organizerEventKeys } from "@/features/events/api/queryKeys"
import { termsQueryOptions, type EventTerm } from "@/features/events/api/terms"
import { CancelTermDialog } from "@/features/events/components/CancelTermDialog/CancelTermDialog"

const term = {
  id: "t1",
  eventId: "e1",
  name: "Srpnový turnus",
  startsOn: "2027-08-02",
  endsOn: "2027-08-08",
  priceCzk: 6900,
  roomMode: "GENDERED" as const,
  roomCount: 2,
  capacity: 60,
  confirmedCount: 18,
  teamCount: 0,
  waitlistedCount: 1,
  toEvaluateCount: 0,
  cancelledAt: null,
  cancelReason: null,
}

const termListKey = organizerEventKeys.terms(term.eventId)

function renderDialog(
  answer: (input: RequestInfo | URL, init?: RequestInit) => Response | Promise<Response>,
) {
  const onClose = vi.fn()
  const onCancelled = vi.fn()
  const fetchMock = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation((input, init) => Promise.resolve(answer(input, init)))
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(termListKey, [term])
  render(
    <QueryClientProvider client={client}>
      <CancelTermDialog
        eventId="e1"
        term={term}
        onClose={onClose}
        onCancelled={onCancelled}
      />
    </QueryClientProvider>,
  )
  return { client, fetchMock, onClose, onCancelled }
}

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } })

describe("CancelTermDialog", () => {
  afterEach(() => {
    onlineManager.setOnline(true)
    vi.restoreAllMocks()
  })

  it("ignores outside clicks and blocks closing while cancellation is pending", async () => {
    const { promise, resolve } = Promise.withResolvers<Response>()
    const { onClose } = renderDialog((input, init) => {
      const method = input instanceof Request ? input.method : init?.method
      return method === "POST" ? promise : json([term])
    })
    await userEvent.click(await screen.findByRole("checkbox"))
    await userEvent.click(document.querySelector("[data-slot=dialog-overlay]")!)
    expect(onClose).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole("button", { name: "Cancel term" }))
    expect(screen.getByRole("button", { name: "Close" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Back" })).toBeDisabled()
    await userEvent.keyboard("{Escape}")
    expect(onClose).not.toHaveBeenCalled()
    resolve(new Response("{}", { status: 400 }))
    await waitFor(() => expect(screen.getByRole("button", { name: "Back" })).toBeEnabled())
    expect(screen.getByRole("button", { name: "Close" })).toBeEnabled()
    await userEvent.click(screen.getByRole("button", { name: "Back" }))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it("releases closing after offline cancellation and blocks it only while checking the result", async () => {
    const user = userEvent.setup()
    const verification = Promise.withResolvers<Response>()
    const { client, fetchMock, onClose } = renderDialog((input, init) => {
      const method = input instanceof Request ? input.method : init?.method
      if (method === "POST") return Promise.reject(new TypeError("Failed to fetch"))
      return onlineManager.isOnline() ? json([term]) : verification.promise
    })
    await user.click(await screen.findByRole("checkbox"))
    const confirm = screen.getByRole("button", { name: "Cancel term" })
    const back = screen.getByRole("button", { name: "Back" })
    const close = screen.getByRole("button", { name: "Close" })
    await waitFor(() => expect(confirm).toBeEnabled())

    onlineManager.setOnline(false)
    await user.click(confirm)
    const verify = await screen.findByRole("button", { name: "Check term status" })
    expect(screen.getByText("Your device is offline.")).toBeVisible()
    expect(back).toBeEnabled()
    expect(close).toBeEnabled()

    await user.click(verify)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
    expect(back).toBeDisabled()
    expect(close).toBeDisabled()
    expect(verify).toBeDisabled()
    await user.keyboard("{Escape}")
    expect(onClose).not.toHaveBeenCalled()

    verification.reject(new TypeError("Failed to fetch"))
    await waitFor(() => expect(back).toBeEnabled())
    expect(close).toBeEnabled()
    expect(verify).toBeEnabled()
    expect(client.getQueryState(termListKey)?.status).toBe("success")
    await user.keyboard("{Escape}")
    expect(onClose).toHaveBeenCalledOnce()
  })

  it("keeps the verified cancellation when an older term list response arrives later", async () => {
    const user = userEvent.setup()
    const cancelled = { ...term, cancelledAt: "2027-07-01" }
    let hasRequestedCancellation = false
    const { client, onCancelled } = renderDialog((input, init) => {
      const method = input instanceof Request ? input.method : init?.method
      if (method === "POST") {
        hasRequestedCancellation = true
        return new Response("{}", { status: 500 })
      }
      return json([hasRequestedCancellation ? cancelled : term])
    })
    await user.click(await screen.findByRole("checkbox"))
    const confirm = screen.getByRole("button", { name: "Cancel term" })
    await waitFor(() => expect(confirm).toBeEnabled())

    const staleList = Promise.withResolvers<EventTerm[]>()
    const backgroundRefresh = client.prefetchQuery({
      ...termsQueryOptions(term.eventId),
      queryFn: () => staleList.promise,
    })
    await user.click(confirm)
    await user.click(await screen.findByRole("button", { name: "Check term status" }))

    await waitFor(() => expect(onCancelled).toHaveBeenCalledWith(cancelled, 19))
    expect(client.getQueryData(termListKey)).toEqual([cancelled])

    staleList.resolve([term])
    await backgroundRefresh
    expect(client.getQueryData(termListKey)).toEqual([cancelled])
  })

  it("updates the term list with the counts refreshed when the dialog opens", async () => {
    const latest = { ...term, confirmedCount: 20, waitlistedCount: 3, toEvaluateCount: 2 }
    const { client } = renderDialog(() => json([latest]))

    expect(await screen.findByRole("checkbox", { name: /25/ })).toBeVisible()
    expect(client.getQueryData(termListKey)).toEqual([latest])
  })

  it("localizes an offline count refresh and keeps the existing term list", async () => {
    onlineManager.setOnline(false)
    const { client } = renderDialog(() => Promise.reject(new TypeError("Failed to fetch")))

    expect(await screen.findByText("Your device is offline.")).toBeVisible()
    expect(screen.getByRole("button", { name: "Cancel term" })).toBeDisabled()
    expect(client.getQueryData(termListKey)).toEqual([term])
  })

  it("blocks the cancellation while the counts cannot be refreshed, until a retry succeeds", async () => {
    let isFailing = true
    renderDialog(() => (isFailing ? new Response("{}", { status: 500 }) : json([term])))

    expect(await screen.findByText("Could not refresh the application counts")).toBeInTheDocument()
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Cancel term" })).toBeDisabled()

    isFailing = false
    await userEvent.click(screen.getByRole("button", { name: "Try again" }))

    await userEvent.click(await screen.findByRole("checkbox"))
    expect(screen.getByRole("button", { name: "Cancel term" })).toBeEnabled()
  })
})
