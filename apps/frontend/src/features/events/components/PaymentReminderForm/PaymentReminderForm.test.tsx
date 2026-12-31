import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { OrganizerEvent } from "@/features/events/api/events"
import { PaymentReminderForm } from "@/features/events/components/PaymentReminderForm/PaymentReminderForm"

const { get, put } = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { get, put } }))
vi.mock("@/lib/notify", () => ({
  notify: { success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() },
}))

const event = { id: "e1", automaticPaymentReminder: false } as OrganizerEvent
const json = (value: unknown) => ({ json: () => Promise.resolve(value) })
const row = {
  applicationTermId: "at1",
  firstName: "Petr",
  lastName: "Černý",
  termName: "Druhý týden",
  startsOn: "2027-07-19",
  endsOn: "2027-07-25",
  owedCzk: 4900,
}

function renderForm() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PaymentReminderForm event={event} />
    </QueryClientProvider>,
  )
}

afterEach(() => vi.resetAllMocks())

describe("PaymentReminderForm", () => {
  it("is off by default and offers saving only after a change", async () => {
    renderForm()
    expect(screen.getByRole("switch")).not.toBeChecked()
    expect(screen.queryByRole("button", { name: "Save changes" })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("switch"))
    expect(screen.getByRole("button", { name: "Save changes" })).toBeVisible()
  })

  it("shows who gets the reminder at once and sends it only after confirming", async () => {
    get.mockReturnValue(json({ applications: 1, rows: [row] }))
    put.mockReturnValue(json({ sent: 1 }))
    renderForm()
    await userEvent.click(screen.getByRole("switch"))
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }))

    const dialog = await screen.findByRole("dialog", { name: "Turn on the automatic reminder?" })
    expect(within(dialog).getByText("Petr Černý")).toBeVisible()
    expect(put).not.toHaveBeenCalled()
    await userEvent.click(within(dialog).getByRole("button", { name: "Turn on and send" }))

    await waitFor(() => expect(put).toHaveBeenCalledOnce())
    expect(put.mock.calls[0]![1]).toEqual({ json: { isEnabled: true } })
  })

  it("switches on without a dialog when nobody is overdue", async () => {
    get.mockReturnValue(json({ applications: 0, rows: [] }))
    put.mockReturnValue(json({ sent: 0 }))
    renderForm()
    await userEvent.click(screen.getByRole("switch"))
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }))
    await waitFor(() => expect(put).toHaveBeenCalledOnce())
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
})
