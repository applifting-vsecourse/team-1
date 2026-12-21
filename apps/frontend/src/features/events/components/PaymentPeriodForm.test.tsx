import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { OrganizerEvent } from "@/features/events/api/events"
import { PaymentPeriodForm } from "@/features/events/components/PaymentPeriodForm"

const { put } = vi.hoisted(() => ({ put: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { put } }))
vi.mock("@/lib/notify", () => ({ notify: { success: vi.fn() } }))

const event = { id: "e1", paymentPeriodDays: 10 } as OrganizerEvent

function renderForm() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PaymentPeriodForm event={event} />
    </QueryClientProvider>,
  )
  return screen.getByLabelText("Payment period (days)")
}

afterEach(() => vi.resetAllMocks())

describe("PaymentPeriodForm", () => {
  it("shows the saved period", () => {
    expect(renderForm()).toHaveValue("10")
  })

  it.each(["", "0", "61", "2.5", "1e1", "2a5"])("does not save %j and says why", async (value) => {
    const input = renderForm()
    await userEvent.clear(input)
    if (value) await userEvent.type(input, value)
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }))

    expect(screen.getByText("Enter a whole number. Allowed range (days): 1–60.")).toBeVisible()
    expect(input).toBeInvalid()
    expect(put).not.toHaveBeenCalled()
  })

  it.each(["1", "60"])("saves %s days", async (value) => {
    put.mockReturnValue({ json: () => new Promise(vi.fn()) })
    const input = renderForm()
    await userEvent.clear(input)
    await userEvent.type(input, value)
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }))

    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("organizer/events/e1/payment-period", {
        json: { paymentPeriodDays: Number(value) },
      }),
    )
  })
})
