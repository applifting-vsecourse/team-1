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
  startsOn: "2099-07-12",
  endsOn: "2099-07-18",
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
  it("distinguishes overlapping terms only once the period exceeds the available days", () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    try {
      vi.setSystemTime(new Date("2099-07-01T12:00:00Z"))
      renderForm()
      expect(screen.queryByRole("alert")).not.toBeInTheDocument()
      fireEvent.change(screen.getByLabelText("Number of days"), { target: { value: "11" } })
      const warning = screen.getByRole("alert")
      expect(warning).toHaveTextContent("First week")
      expect(warning).toHaveTextContent("Second week")
      expect(warning).toHaveTextContent("due 11 Jul")
    } finally {
      vi.useRealTimers()
    }
  })

  it("opens on the term month even if the last selectable date is in June", async () => {
    const term = { ...firstTerm, startsOn: "2099-07-01" }
    renderForm({ ...event, terms: [term], isPaymentDateFixed: true })
    await userEvent.click(screen.getByRole("button", { name: "Choose a date in the calendar" }))
    expect(screen.getByRole("button", { name: "July 2099" })).toBeVisible()
    expect(screen.getByText("12")).toBeDisabled()
    await userEvent.click(screen.getByRole("button", { name: "Previous month" }))
    expect(screen.getByText("30")).toBeEnabled()
  })

  it("lists only deadlines shortened by a term and still allows saving", () => {
    renderForm({
      ...event,
      terms: [
        firstTerm,
        { ...firstTerm, id: "later", startsOn: "2199-07-12", endsOn: "2199-07-18" },
      ],
    })
    fireEvent.change(screen.getByLabelText("Number of days"), { target: { value: "36500" } })
    expect(screen.getByRole("alert")).toHaveTextContent("due 11 Jul")
    expect(screen.getByRole("alert")).not.toHaveTextContent("2199")
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled()
  })

  it.each([
    [2, "each of the two terms"],
    [3, "Number of terms: 3"],
  ] as const)("summarizes %i affected terms", (count, summary) => {
    renderForm({
      ...event,
      terms: Array.from({ length: count }, (_, index) => ({ ...firstTerm, id: String(index) })),
    })
    fireEvent.change(screen.getByLabelText("Number of days"), { target: { value: "36500" } })
    expect(screen.getByRole("alert")).toHaveTextContent(summary)
  })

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

  it("has the header of the other settings cards: title, description and an always visible form", () => {
    renderForm()
    expect(screen.getByRole("heading", { name: "Payment due" })).toBeVisible()
    expect(
      screen.getByText("When the applicant has to pay after the application is confirmed."),
    ).toBeVisible()
    expect(screen.getByRole("button", { name: "Save changes" })).toBeVisible()
    expect(screen.getByRole("button", { name: "Discard changes" })).toBeVisible()
  })

  it("enables discarding only while there is something to discard, and restores the saved days", async () => {
    renderForm()
    const discard = screen.getByRole("button", { name: "Discard changes" })
    expect(discard).toBeDisabled()
    const input = screen.getByLabelText("Number of days")
    await userEvent.clear(input)
    await userEvent.type(input, "30")
    expect(discard).toBeEnabled()
    await userEvent.click(discard)
    expect(input).toHaveValue("10")
    expect(discard).toBeDisabled()
  })

  it.each(["0", ""])("sets 1 with the plus button when the field holds %j", async (value) => {
    renderForm()
    const input = screen.getByLabelText("Number of days")
    await userEvent.clear(input)
    if (value) await userEvent.type(input, value)
    await userEvent.click(screen.getByRole("button", { name: "Increase by one day" }))
    expect(input).toHaveValue("1")
  })

  it("never goes below 1 with the minus button", async () => {
    renderForm()
    const input = screen.getByLabelText("Number of days")
    await userEvent.clear(input)
    await userEvent.type(input, "0")
    expect(screen.getByRole("button", { name: "Decrease by one day" })).toBeDisabled()
    await userEvent.clear(input)
    await userEvent.type(input, "2")
    await userEvent.click(screen.getByRole("button", { name: "Decrease by one day" }))
    expect(input).toHaveValue("1")
    expect(screen.getByRole("button", { name: "Decrease by one day" })).toBeDisabled()
  })

  it("has no upper limit of its own: 200 days saves", async () => {
    put.mockReturnValue({ json: () => new Promise(vi.fn()) })
    renderForm()
    const input = screen.getByLabelText("Number of days")
    await userEvent.clear(input)
    await userEvent.type(input, "200")
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }))
    await waitFor(() => expect(put).toHaveBeenCalled())
  })

  it("rejects a due date on the day the term starts and says the latest day", async () => {
    renderForm()
    await userEvent.click(screen.getByRole("radio", { name: "Fixed date" }))
    const first = screen.getByRole("textbox", { name: /First week/ })
    fireEvent.change(first, { target: { value: "2099-07-12" } })
    fireEvent.change(screen.getByRole("textbox", { name: /Second week/ }), {
      target: { value: "2099-07-11" },
    })
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }))
    expect(first).toHaveAccessibleDescription(
      "The due date must be 11 Jul 2099 at the latest, the day before the term starts.",
    )
    expect(put).not.toHaveBeenCalled()
  })

  it("asks for no date of a term that is running", async () => {
    const running = {
      ...firstTerm,
      id: "now",
      name: "Running week",
      startsOn: "2000-07-12",
      endsOn: "2099-07-18",
    }
    renderForm({ ...event, terms: [running, ...event.terms] })
    await userEvent.click(screen.getByRole("radio", { name: "Fixed date" }))
    expect(screen.queryByRole("textbox", { name: /Running week/ })).not.toBeInTheDocument()
  })
})
