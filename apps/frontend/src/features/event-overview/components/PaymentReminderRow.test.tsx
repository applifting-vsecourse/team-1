import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { PaymentReminderRow } from "@/features/event-overview/components/PaymentReminderRow"

const { put } = vi.hoisted(() => ({ put: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { put } }))

const term = {
  termId: "t1",
  status: "CONFIRMED",
  owedCzk: 4900,
  paymentReminderSentAt: null,
  paymentReminderDeliveredAt: null,
  paymentReminderSentByName: null,
} as PaymentTerm
const application = {
  id: "a1",
  nextReminderAttemptInMs: null,
  paymentReminderDisabledAt: null,
  paymentReminderDisabledByName: null,
} as PaymentApplication

function renderRow(next: Partial<PaymentTerm> = {}, app: Partial<PaymentApplication> = {}) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PaymentReminderRow
        term={{ ...term, ...next }}
        application={{ ...application, ...app }}
      />
    </QueryClientProvider>,
  )
}

afterEach(() => vi.resetAllMocks())

describe("PaymentReminderRow", () => {
  it("says when and by whom a reminder was sent by hand, or that it went out automatically", () => {
    renderRow({
      paymentReminderSentAt: "2026-11-03T09:14:00Z",
      paymentReminderDeliveredAt: "2026-11-03T09:14:00Z",
      paymentReminderSentByName: "Eva Malá",
    })
    expect(screen.getByText(/by hand, Eva Malá/)).toBeVisible()
    expect(screen.queryByRole("switch")).not.toBeInTheDocument()
  })

  it("says automatically when the scheduler sent it", () => {
    renderRow({ paymentReminderSentAt: "2026-11-03T09:14:00Z" })
    expect(screen.getByText(/automatically/)).toBeVisible()
  })

  it("switches the reminder off for the application", async () => {
    put.mockResolvedValue({})
    renderRow()
    await userEvent.click(screen.getByRole("switch", { name: "Send the payment reminder" }))
    await waitFor(() => expect(put).toHaveBeenCalledOnce())
    expect(put.mock.calls[0]).toEqual([
      "organizer/applications/a1/payments/reminder",
      { json: { isEnabled: false } },
    ])
  })

  it("shows who switched it off and offers nothing for a term without debt", () => {
    renderRow(
      {},
      {
        paymentReminderDisabledAt: "2026-11-05T10:00:00Z",
        paymentReminderDisabledByName: "Eva Malá",
      },
    )
    expect(screen.getByRole("switch")).not.toBeChecked()
    expect(screen.getByText(/Switched off by Eva Malá/)).toBeVisible()
  })

  it("renders nothing for a term that owes nothing", () => {
    renderRow({ owedCzk: 0 })
    expect(screen.queryByRole("switch")).not.toBeInTheDocument()
  })
})
