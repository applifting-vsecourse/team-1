import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { todayIsoInAppZone } from "@/lib/date-input"
import { formatCzk as formatMoney } from "@/lib/money"
import { notify } from "@/lib/notify"

import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"

import { CancellationFeeDialog } from "./CancellationFeeDialog"
import { DeleteCancellationFeeDialog } from "./DeleteCancellationFeeDialog"
import { RetainedRefundDialog } from "./RetainedRefundDialog"

const term: PaymentTerm = {
  termId: "t6",
  termNumber: 6,
  name: "Sixth week",
  variableSymbol: "2027001006",
  status: "CANCELLED",
  priceCzk: 4900,
  startsOn: "2027-08-16",
  endsOn: "2027-08-22",
  dueCzk: 0,
  paidCzk: 2000,
  owedCzk: -2000,
  refundableCzk: 2000,
  retainedCzk: 0,
  retainedOn: null,
  paymentStatus: "OVERPAID",
  paymentDueAt: null,
  paymentReminderSentAt: null,
  paymentReminderDeliveredAt: null,
  paymentReminderSentByName: null,
}
const kept: PaymentTerm = {
  ...term,
  refundableCzk: 0,
  retainedCzk: 2000,
  retainedOn: "2027-03-05",
  paymentStatus: "NOTHING_DUE",
}
const application = { id: "a1", eventId: "e1" } as PaymentApplication

/** The page text has plain spaces where the formatted amount has a non-breaking one. */
const formatCzk = (amount: number) => formatMoney(amount).replaceAll("\u00a0", " ")

const wrap = (node: ReactNode) =>
  render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>)

/** Every request with its body, read while it is being sent. */
const respond = () => {
  const requests: { method: string; path: string; body: unknown }[] = []
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    const text = await request.text()
    requests.push({
      method: request.method,
      path: new URL(request.url).pathname,
      body: text ? (JSON.parse(text) as unknown) : null,
    })
    return Response.json({})
  })
  return requests
}

afterEach(() => vi.restoreAllMocks())

describe("CancellationFeeDialog", () => {
  it("writes the kept amount, prefilled with the overpayment and dated today", async () => {
    const user = userEvent.setup()
    const requests = respond()
    const success = vi.spyOn(notify, "success")
    wrap(
      <CancellationFeeDialog
        application={application}
        term={term}
        onClose={vi.fn()}
      />,
    )

    expect(screen.getByLabelText("Kept amount *")).toHaveValue("2,000")
    await user.click(screen.getByRole("button", { name: "Record amount" }))

    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0]).toEqual({
      method: "PUT",
      path: expect.stringMatching(/applications\/a1\/terms\/t6\/cancellation-fee$/) as string,
      body: { amountCzk: 2000, date: todayIsoInAppZone() },
    })
    await waitFor(() => expect(success).toHaveBeenCalledWith("Kept amount recorded"))
  })

  it("refuses an amount above the overpayment without sending it", async () => {
    const user = userEvent.setup()
    const requests = respond()
    wrap(
      <CancellationFeeDialog
        application={application}
        term={term}
        onClose={vi.fn()}
      />,
    )

    const field = screen.getByLabelText("Kept amount *")
    await user.clear(field)
    await user.type(field, "2500")
    await user.click(screen.getByRole("button", { name: "Record amount" }))

    expect(
      await screen.findByText(
        `The kept amount cannot be higher than the overpayment of ${formatCzk(2000)}.`,
      ),
    ).toBeInTheDocument()
    expect(requests).toHaveLength(0)
  })

  const submitRejected = async (response: Response) => {
    const user = userEvent.setup()
    const client = new QueryClient()
    const dialog = (refundableCzk: number) => (
      <QueryClientProvider client={client}>
        <CancellationFeeDialog
          application={application}
          term={{ ...term, paidCzk: refundableCzk, owedCzk: -refundableCzk, refundableCzk }}
          onClose={vi.fn()}
        />
      </QueryClientProvider>
    )
    const request = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(response)
    const { rerender } = render(dialog(2000))
    await user.click(screen.getByRole("button", { name: "Record amount" }))
    await waitFor(() => expect(request).toHaveBeenCalledOnce())
    await waitFor(() => expect(client.isMutating()).toBe(0))
    return (limit: number) => rerender(dialog(limit))
  }

  it("drops the old server error when the limit changes and the amount is corrected", async () => {
    const user = userEvent.setup()
    const refresh = await submitRejected(
      Response.json(
        {
          code: "CANCELLATION_FEE_EXCEEDS_OVERPAYMENT",
          params: { maximum: "1500", context: "limit" },
        },
        { status: 409 },
      ),
    )
    refresh(1500)
    expect(await screen.findByRole("alert")).toHaveTextContent("You can keep at most CZK 1500.")

    refresh(3000)
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument())
    expect(screen.getByRole("dialog")).toHaveTextContent(`Overpayment: ${formatCzk(3000)}`)
    const amount = screen.getByLabelText("Kept amount *")
    expect(amount).toHaveValue("2,000")

    await user.clear(amount)
    await user.type(amount, "1000")
    refresh(1500)
    expect(screen.getByRole("dialog")).toHaveTextContent(`Overpayment: ${formatCzk(1500)}`)
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("keeps an unrelated server error when the limit changes", async () => {
    const refresh = await submitRejected(Response.json({ code: "FORBIDDEN" }, { status: 403 }))
    expect(await screen.findByRole("alert")).toHaveTextContent("You don't have access to this.")

    refresh(3000)
    expect(screen.getByRole("alert")).toHaveTextContent("You don't have access to this.")
  })

  it("edits an existing amount up to what the term holds and offers to delete it", async () => {
    const user = userEvent.setup()
    const onDelete = vi.fn()
    wrap(
      <CancellationFeeDialog
        application={application}
        term={kept}
        onDelete={onDelete}
        onClose={vi.fn()}
      />,
    )

    expect(screen.getByText(new RegExp(`At most: ${formatCzk(2000)}`))).toBeInTheDocument()
    expect(screen.getByLabelText("Kept amount *")).toHaveValue("2,000")
    await user.click(screen.getByRole("button", { name: "Delete kept amount" }))
    expect(onDelete).toHaveBeenCalled()
  })
})

describe("DeleteCancellationFeeDialog", () => {
  it("shows how the overpayment changes and deletes the amount", async () => {
    const user = userEvent.setup()
    const requests = respond()
    wrap(
      <DeleteCancellationFeeDialog
        application={application}
        term={kept}
        onClose={vi.fn()}
      />,
    )

    expect(screen.getByText(`Overpayment: ${formatCzk(0)} → ${formatCzk(2000)}`)).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Delete" }))

    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0]).toMatchObject({ method: "DELETE" })
  })
})

describe("RetainedRefundDialog", () => {
  it("refunds part of the kept amount from the kept amount", async () => {
    const user = userEvent.setup()
    const requests = respond()
    wrap(
      <RetainedRefundDialog
        application={application}
        term={kept}
        onClose={vi.fn()}
      />,
    )

    await user.type(screen.getByLabelText("Refund *"), "500")
    expect(screen.getByText(`Kept afterwards: ${formatCzk(1500)}.`)).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Record refund" }))

    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0]).toMatchObject({
      method: "POST",
      body: { amountCzk: 500, termId: "t6", fromRetained: true },
    })
  })

  it("refuses a refund above the kept amount", async () => {
    const user = userEvent.setup()
    const requests = respond()
    wrap(
      <RetainedRefundDialog
        application={application}
        term={kept}
        onClose={vi.fn()}
      />,
    )

    await user.type(screen.getByLabelText("Refund *"), "2500")
    await user.click(screen.getByRole("button", { name: "Record refund" }))

    expect(
      await screen.findByText(
        `The refunded amount cannot be higher than the kept amount of ${formatCzk(2000)}.`,
      ),
    ).toBeInTheDocument()
    expect(requests).toHaveLength(0)
  })
})
