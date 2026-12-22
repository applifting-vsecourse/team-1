import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { OrganizerEvent } from "@/features/events/api/events"
import { PaymentPeriodForm } from "@/features/events/components/PaymentPeriodForm"

const { put } = vi.hoisted(() => ({ put: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { put } }))
vi.mock("@/lib/notify", () => ({ notify: { success: vi.fn() } }))

const firstTerm = {
  id: "t1",
  name: "First week",
  startsOn: "2027-07-12",
  endsOn: "2027-07-18",
  paymentDueOn: null,
  roomMode: "GENDERED",
  roomCount: 0,
  capacity: 0,
  confirmedCount: 0,
} satisfies OrganizerEvent["terms"][number]

const event = {
  id: "e1",
  paymentPeriodDays: 10,
  isPaymentDateFixed: false,
  terms: [firstTerm, { ...firstTerm, id: "t2", name: "Second week" }],
} as OrganizerEvent

function renderForm(current = event) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PaymentPeriodForm event={current} />
    </QueryClientProvider>,
  )
}

afterEach(() => vi.resetAllMocks())

describe("PaymentPeriodForm", () => {
  it("shows the saved period", () => {
    renderForm()
    expect(screen.getByLabelText("Number of days")).toHaveValue("10")
  })

  it("normalizes leading zeros when leaving the days field", async () => {
    renderForm()
    const input = screen.getByLabelText("Number of days")
    await userEvent.clear(input)
    await userEvent.type(input, "00000000000014")
    await userEvent.tab()
    expect(input).toHaveValue("14")
  })

  it.each(["", "0", "-1", "2.5", "1e1", "2a5"])("does not save %j and says why", async (value) => {
    renderForm()
    const input = screen.getByLabelText("Number of days")
    await userEvent.clear(input)
    if (value) await userEvent.type(input, value)
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }))

    expect(screen.getByText("Enter a whole number of days, at least 1.")).toBeVisible()
    expect(input).toBeInvalid()
    expect(put).not.toHaveBeenCalled()
  })

  it("rejects a value outside the integer storage range", async () => {
    renderForm()
    const input = screen.getByLabelText("Number of days")
    await userEvent.clear(input)
    await userEvent.type(input, "2147483648")
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }))

    expect(screen.getByText("Enter a period of at most 2,147,483,647 days.")).toBeVisible()
    expect(input).toBeInvalid()
    expect(put).not.toHaveBeenCalled()
  })

  it.each(["1", "61", "180", "2147483647"])("saves %s days", async (value) => {
    put.mockReturnValue({ json: () => new Promise(vi.fn()) })
    renderForm()
    const input = screen.getByLabelText("Number of days")
    await userEvent.clear(input)
    await userEvent.type(input, value)
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }))

    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("organizer/events/e1/payment-period", {
        json: { paymentPeriodDays: Number(value) },
      }),
    )
  })
  it("requires a current date for each term and submits their dates together", async () => {
    put.mockReturnValue({ json: () => new Promise(vi.fn()) })
    const finished = {
      ...firstTerm,
      id: "past",
      name: "Finished week",
      startsOn: "2000-07-12",
      endsOn: "2000-07-18",
    }
    renderForm({ ...event, terms: [finished, ...event.terms] })
    await userEvent.click(screen.getByRole("radio", { name: "Fixed date" }))
    expect(screen.queryByRole("textbox", { name: /Finished week/ })).not.toBeInTheDocument()
    const first = screen.getByRole("textbox", { name: /First week/ })
    const second = screen.getByRole("textbox", { name: /Second week/ })
    const save = screen.getByRole("button", { name: "Save changes" })
    fireEvent.change(first, { target: { value: "2000-03-31" } })
    await userEvent.click(save)
    expect(first).toHaveAccessibleDescription("The date cannot be in the past.")
    expect(second).toHaveAccessibleDescription("Enter the payment due date.")
    expect(put).not.toHaveBeenCalled()

    fireEvent.change(first, { target: { value: "2099-03-31" } })
    fireEvent.change(second, { target: { value: "2099-04-01" } })
    await userEvent.click(save)
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("organizer/events/e1/payment-period", {
        json: {
          paymentDates: [
            { termId: "t1", paymentDueOn: "2099-03-31" },
            { termId: "t2", paymentDueOn: "2099-04-01" },
          ],
        },
      }),
    )
  })

  it("restores the saved fixed dates when an organizer discards a change of mode", async () => {
    renderForm({
      ...event,
      isPaymentDateFixed: true,
      terms: [{ ...firstTerm, paymentDueOn: "2099-03-31" }],
    })
    expect(screen.getByRole("textbox", { name: /First week/ })).toHaveValue("31/03/2099")
    await userEvent.click(screen.getByRole("radio", { name: "Days from confirmation" }))
    expect(screen.queryByRole("textbox", { name: /First week/ })).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: "Discard changes" }))
    expect(screen.getByRole("radio", { name: "Fixed date" })).toBeChecked()
    expect(screen.getByRole("textbox", { name: /First week/ })).toHaveValue("31/03/2099")
  })
})
