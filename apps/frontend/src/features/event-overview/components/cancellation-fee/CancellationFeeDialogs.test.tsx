import type { ReactNode } from "react"
import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
  QueryObserver,
} from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { api } from "@/lib/api-client"
import { todayIsoInAppZone } from "@/lib/date-input"
import { formatCzk as formatMoney } from "@/lib/money"
import { notify } from "@/lib/notify"

import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"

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

const wrap = (node: ReactNode, client = new QueryClient()) =>
  render(<QueryClientProvider client={client}>{node}</QueryClientProvider>)

type Balances = { overpaymentCzk: number; retainedCzk: number }

const refusal = (code: string, limit?: Balances) =>
  Response.json(
    {
      statusCode: 409,
      code,
      message: code,
      ...(limit && {
        params: {
          maximum: String(limit.overpaymentCzk + limit.retainedCzk),
          context: "limit",
          overpaymentCzk: String(limit.overpaymentCzk),
          retainedCzk: String(limit.retainedCzk),
        },
      }),
    },
    { status: 409 },
  )

/** The preview refuses every amount above these balances; nothing else may be sent. */
const respondOverLimit = (overpaymentCzk: number, retainedCzk: number) => {
  const writes: string[] = []
  vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
    const request = input as Request
    if (request.method !== "GET") writes.push(request.method)
    return Promise.resolve(
      refusal("CANCELLATION_FEE_REFUND_EXCEEDS_AVAILABLE", { overpaymentCzk, retainedCzk }),
    )
  })
  return writes
}

/** Previews and writes answered one by one, so a test can change them on the way. */
const serve = (handlers: {
  preview: () => Response | Promise<Response>
  write?: () => Response | Promise<Response>
}) => {
  const sent = { previews: 0, writes: 0 }
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    if ((input as Request).url.includes("refund-preview")) {
      sent.previews += 1
      return handlers.preview()
    }
    sent.writes += 1
    return (handlers.write ?? (() => Response.json({})))()
  })
  return sent
}

/** Every request with its body, read while it is being sent. */
const respond = (preview?: object) => {
  const requests: { method: string; path: string; body: unknown }[] = []
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    const text = await request.text()
    // The preview reads only; the requests under test are the writes.
    if (request.url.includes("refund-preview")) return Response.json(preview)
    requests.push({
      method: request.method,
      path: new URL(request.url).pathname,
      body: text ? (JSON.parse(text) as unknown) : null,
    })
    return Response.json({})
  })
  return requests
}

afterEach(() => {
  vi.restoreAllMocks()
  onlineManager.setOnline(true)
})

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
    const requests = respond({
      overpaymentCzk: 0,
      retainedCzk: 2000,
      fromRetainedCzk: 500,
      overpaymentAfterCzk: 0,
      retainedAfterCzk: 1500,
    })
    wrap(
      <RetainedRefundDialog
        application={application}
        term={kept}
        onClose={vi.fn()}
      />,
    )

    await user.type(screen.getByLabelText("Refund *"), "500")
    expect(await screen.findByText(`Kept afterwards: ${formatCzk(1500)}.`)).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Record refund" }))

    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0]).toMatchObject({
      method: "POST",
      body: { amountCzk: 500, termId: "t6", fromRetained: true },
    })
  })

  it("refuses a refund above the kept amount", async () => {
    const user = userEvent.setup()
    const writes = respondOverLimit(0, 2000)
    wrap(
      <RetainedRefundDialog
        application={application}
        term={kept}
        onClose={vi.fn()}
      />,
    )

    await user.type(screen.getByLabelText("Refund *"), "2500")

    expect(
      await screen.findByText(
        `The refunded amount cannot be higher than the kept amount of ${formatCzk(2000)}.`,
      ),
    ).toBeInTheDocument()
    expect(screen.getByLabelText("Refund *")).toHaveAttribute("aria-invalid", "true")
    // Without an overpayment the term's line does not repeat the limit.
    expect(screen.getByRole("dialog")).not.toHaveTextContent("Kept:")
    // The limit is said once, under the field.
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Record refund" })).toBeDisabled()
    expect(writes).toHaveLength(0)
  })

  it("shows how one refund splits between the overpayment and the kept amount", async () => {
    const user = userEvent.setup()
    const requests = respond({
      overpaymentCzk: 1000,
      retainedCzk: 2000,
      fromRetainedCzk: 500,
      overpaymentAfterCzk: 0,
      retainedAfterCzk: 1500,
    })
    wrap(
      <RetainedRefundDialog
        application={application}
        term={{ ...kept, paidCzk: 3000, refundableCzk: 1000 }}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByRole("dialog")).toHaveTextContent(
      `Overpayment: ${formatCzk(1000)} · Kept: ${formatCzk(2000)}`,
    )

    await user.type(screen.getByLabelText("Refund *"), "1500")
    expect(
      await screen.findByText(
        `Overpayment: ${formatCzk(1000)} → ${formatCzk(0)} · Kept: ${formatCzk(2000)} → ${formatCzk(1500)}`,
      ),
    ).toBeInTheDocument()
    // Each amount shows once: the split line replaces the ones in the context.
    expect(screen.getByRole("dialog")).not.toHaveTextContent(`Overpayment: ${formatCzk(1000)} ·`)
    await user.click(screen.getByRole("button", { name: "Record refund" }))

    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0]).toMatchObject({
      body: {
        amountCzk: 1500,
        fromRetained: true,
        expectedOverpaymentCzk: 1000,
        expectedRetainedCzk: 2000,
      },
    })
  })

  it("refuses a refund above the overpayment and the kept amount together", async () => {
    const user = userEvent.setup()
    const writes = respondOverLimit(1000, 2000)
    wrap(
      <RetainedRefundDialog
        application={application}
        term={{ ...kept, paidCzk: 3000, refundableCzk: 1000 }}
        onClose={vi.fn()}
      />,
    )

    await user.type(screen.getByLabelText("Refund *"), "3001")

    expect(
      await screen.findByText(
        `The refunded amount cannot be higher than the overpayment and the kept amount together: ${formatCzk(3000)}.`,
      ),
    ).toBeInTheDocument()
    expect(writes).toHaveLength(0)
  })

  it("does not record a refund whose split could not be shown", async () => {
    const user = userEvent.setup()
    // An answer the schema refuses stands for a failed preview.
    const requests = respond({})
    wrap(
      <RetainedRefundDialog
        application={application}
        term={{ ...kept, paidCzk: 3000, refundableCzk: 1000 }}
        onClose={vi.fn()}
      />,
    )

    await user.type(screen.getByLabelText("Refund *"), "1500")

    expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible()
    expect(screen.getByRole("button", { name: "Record refund" })).toBeDisabled()
    expect(requests).toHaveLength(0)
  })

  /** Balances another organizer changed after the card was read. */
  const changed = {
    overpaymentCzk: 2000,
    retainedCzk: 1000,
    fromRetainedCzk: 0,
    overpaymentAfterCzk: 500,
    retainedAfterCzk: 1000,
  }
  const both = { ...kept, paidCzk: 3000, refundableCzk: 1000 }

  it("shows the balances before and after from the same preview", async () => {
    const user = userEvent.setup()
    respond(changed)
    wrap(
      <RetainedRefundDialog
        application={application}
        term={both}
        onClose={vi.fn()}
      />,
    )

    await user.type(screen.getByLabelText("Refund *"), "1500")

    expect(
      await screen.findByText(
        `Overpayment: ${formatCzk(2000)} → ${formatCzk(500)} · Kept: ${formatCzk(1000)} → ${formatCzk(1000)}`,
      ),
    ).toBeInTheDocument()
  })

  it("forgets the split when its reload fails and does not preview again after saving", async () => {
    const user = userEvent.setup()
    let writes = 0
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      if ((input as Request).url.includes("refund-preview")) {
        return Promise.resolve(Response.json(writes === 0 ? changed : {}))
      }
      writes += 1
      const refusal = { statusCode: 409, code: "REFUND_SPLIT_CHANGED", message: "changed" }
      return Promise.resolve(Response.json(refusal, { status: 409 }))
    })
    wrap(
      <RetainedRefundDialog
        application={application}
        term={both}
        onClose={vi.fn()}
      />,
    )

    await user.type(screen.getByLabelText("Refund *"), "1500")
    await screen.findByText(/Overpayment: .* → /)
    await user.click(screen.getByRole("button", { name: "Record refund" }))

    expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible()
    expect(screen.queryByText(/Overpayment: .* → /)).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Record refund" })).toBeDisabled()
    expect(writes).toBe(1)
  })

  it("does not preview the refund again while the screen refreshes after saving", async () => {
    const user = userEvent.setup()
    let previews = 0
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      if (!(input as Request).url.includes("refund-preview")) {
        return Promise.resolve(Response.json({}))
      }
      previews += 1
      return Promise.resolve(Response.json(changed))
    })
    const onClose = vi.fn()
    wrap(
      <RetainedRefundDialog
        application={application}
        term={both}
        onClose={onClose}
      />,
    )

    await user.type(screen.getByLabelText("Refund *"), "1500")
    await screen.findByText(/Overpayment: .* → /)
    const before = previews
    await user.click(screen.getByRole("button", { name: "Record refund" }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(previews).toBe(before)
  })

  const open = (client?: QueryClient, onClose = vi.fn()) => ({
    onClose,
    ...wrap(
      <RetainedRefundDialog
        application={application}
        term={both}
        onClose={onClose}
      />,
      client,
    ),
  })
  const submit = () => screen.getByRole("button", { name: "Record refund" })
  const splitLine = () => screen.queryByText(/Overpayment: .* → /)

  it("explains the API maximum without previewing or writing the first amount above it", async () => {
    const user = userEvent.setup()
    const sent = serve({ preview: () => Response.json(changed) })
    open()
    const field = screen.getByLabelText("Refund *")
    await user.click(field)
    await user.paste("2147483648")
    await user.click(submit())

    expect(await screen.findByText(`Maximum refund: ${formatCzk(2_147_483_647)}.`)).toBeVisible()
    expect(field).toHaveAttribute("aria-invalid", "true")
    expect(sent).toEqual({ previews: 0, writes: 0 })
  })

  it("refreshes the payment detail only once when the kept amount is gone", async () => {
    const user = userEvent.setup()
    const client = new QueryClient()
    const sent = serve({ preview: () => refusal("CANCELLATION_FEE_NOT_FOUND") })
    const refresh = vi.spyOn(client, "invalidateQueries")
    open(client)
    const field = screen.getByLabelText("Refund *")
    await user.type(field, "1")
    expect(await screen.findByRole("alert")).toHaveTextContent(/select “Record refund” again/)
    await user.type(field, "500")
    await user.clear(field)

    expect(refresh).toHaveBeenCalledExactlyOnceWith({
      queryKey: overviewKeys.paymentsOf(application.id),
      exact: true,
    })
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument()
    expect(screen.getByRole("alert")).toHaveTextContent(/No kept amount/)
    expect(submit()).toBeDisabled()
    expect(sent).toEqual({ previews: 1, writes: 0 })
  })

  it("accepts more than the card held on opening when the server does", async () => {
    const user = userEvent.setup()
    const sent = serve({ preview: () => Response.json({ ...changed, retainedAfterCzk: 500 }) })
    open()

    // The card said at most 3,000; a payment has arrived since.
    await user.type(screen.getByLabelText("Refund *"), "3500")
    await screen.findByText(/Overpayment: .* → /)
    await user.click(submit())

    await waitFor(() => expect(sent.writes).toBe(1))
  })

  it("keeps the confirmation off while the preview waits for a connection", async () => {
    const user = userEvent.setup()
    const client = new QueryClient()
    const sent = serve({ preview: () => Response.json(changed) })
    const first = open(client)
    await user.type(screen.getByLabelText("Refund *"), "1500")
    await screen.findByText(/Overpayment: .* → /)
    first.unmount()

    onlineManager.setOnline(false)
    open(client)
    await user.type(screen.getByLabelText("Refund *"), "1500")

    expect(await screen.findByText("The split of the refund could not be loaded.")).toBeVisible()
    expect(splitLine()).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument()
    expect(submit()).toBeDisabled()
    expect(sent.writes).toBe(0)

    onlineManager.setOnline(true)
    expect(await screen.findByText(/Overpayment: .* → /)).toBeVisible()
    expect(submit()).toBeEnabled()
  })

  it.each([
    ["a gateway timeout", () => new Response(null, { status: 504 })],
    ["a lost response", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("offers no new split after %s and closes after a refresh", async (_, write) => {
    const user = userEvent.setup()
    const sent = serve({ preview: () => Response.json(changed), write })
    const { onClose } = open()
    await user.type(screen.getByLabelText("Refund *"), "1500")
    await screen.findByText(/Overpayment: .* → /)
    const before = sent.previews
    await user.click(submit())

    expect(await screen.findByText("The result of this entry could not be verified.")).toBeVisible()
    expect(screen.getAllByRole("alert")).toHaveLength(1)
    expect(splitLine()).not.toBeInTheDocument()
    expect(screen.getByRole("dialog")).not.toHaveTextContent("Kept:")
    expect(screen.queryByRole("button", { name: "Record refund" })).not.toBeInTheDocument()
    await user.type(screen.getByLabelText("Refund *"), "{Enter}")

    await user.click(screen.getByRole("button", { name: "Refresh overview" }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(sent).toEqual({ previews: before, writes: 1 })
  })

  it("says only what the preview says once nothing is left to refund", async () => {
    const user = userEvent.setup()
    let isRefunded = false
    serve({
      preview: () => (isRefunded ? refusal("CANCELLATION_FEE_NOT_FOUND") : Response.json(changed)),
      write: () => {
        isRefunded = true
        return refusal("REFUND_SPLIT_CHANGED")
      },
    })
    open()
    await user.type(screen.getByLabelText("Refund *"), "1500")
    await screen.findByText(/Overpayment: .* → /)
    await user.click(submit())

    await waitFor(() => expect(screen.getAllByRole("alert")).toHaveLength(1))
    expect(screen.getByRole("alert")).not.toHaveTextContent("confirm again")
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument()
    expect(submit()).toBeDisabled()
  })

  it("shows the new split after a refusal and drops the warning with a new amount", async () => {
    const user = userEvent.setup()
    const sent = serve({
      preview: () => Response.json(changed),
      write: () => refusal("REFUND_SPLIT_CHANGED"),
    })
    open()
    await user.type(screen.getByLabelText("Refund *"), "1500")
    await screen.findByText(/Overpayment: .* → /)
    await user.click(submit())

    expect(await screen.findByRole("alert")).toHaveTextContent("confirm again")
    await waitFor(() => expect(submit()).toBeEnabled())
    await user.type(screen.getByLabelText("Refund *"), "0")

    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(sent.writes).toBe(1)
  })

  it("shows the balances behind the limit instead of the ones read on opening", async () => {
    const user = userEvent.setup()
    respondOverLimit(2500, 1500)
    open()

    await user.type(screen.getByLabelText("Refund *"), "5000")

    await screen.findByText(new RegExp(`together: ${formatCzk(4000)}`))
    expect(screen.getByRole("dialog")).toHaveTextContent(
      `Overpayment: ${formatCzk(2500)} · Kept: ${formatCzk(1500)}`,
    )
  })

  it("names both balances when only their split moved and the sum stayed", async () => {
    const user = userEvent.setup()
    const moved = { overpaymentCzk: 500, retainedCzk: 1500 }
    respondOverLimit(moved.overpaymentCzk, moved.retainedCzk)
    wrap(
      <RetainedRefundDialog
        application={application}
        term={kept}
        onClose={vi.fn()}
      />,
    )

    await user.type(screen.getByLabelText("Refund *"), "2500")

    await screen.findByText(new RegExp(`kept amount together: ${formatCzk(2000)}`))
    expect(screen.getByRole("dialog")).toHaveTextContent(
      `Overpayment: ${formatCzk(500)} · Kept: ${formatCzk(1500)}`,
    )
  })

  /** 1,500 previewed with an overpayment of 1,000; another organizer then returns all of it. */
  const before = {
    overpaymentCzk: 1000,
    retainedCzk: 2000,
    fromRetainedCzk: 500,
    overpaymentAfterCzk: 0,
    retainedAfterCzk: 1500,
  }
  const emptied = {
    ...before,
    overpaymentCzk: 0,
    fromRetainedCzk: 1500,
    retainedAfterCzk: 500,
  }

  it("names the verified kept amount next to the new split after a refusal", async () => {
    const user = userEvent.setup()
    let isRefused = false
    serve({
      preview: () => Response.json(isRefused ? emptied : before),
      write: () => {
        isRefused = true
        return refusal("REFUND_SPLIT_CHANGED")
      },
    })
    open()
    await user.type(screen.getByLabelText("Refund *"), "1500")
    await screen.findByText(/Overpayment: .* → /)
    await user.click(submit())

    await screen.findByText(`Kept afterwards: ${formatCzk(500)}.`)
    expect(screen.getByRole("alert")).toHaveTextContent("confirm again")
    expect(screen.getByRole("dialog")).toHaveTextContent(`Kept: ${formatCzk(2000)}`)
    expect(submit()).toBeEnabled()

    // A new amount above what is left: the limit once, and no stale balances next to the term.
    serve({ preview: () => refusal("CANCELLATION_FEE_REFUND_EXCEEDS_AVAILABLE", emptied) })
    await user.clear(screen.getByLabelText("Refund *"))
    await user.type(screen.getByLabelText("Refund *"), "2500")
    await screen.findByText(new RegExp(`kept amount of ${formatCzk(2000)}`))
    expect(screen.getByRole("dialog").textContent?.split("2,000")).toHaveLength(2)
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("reads the new split once after a refusal, even with a slow refresh", async () => {
    const user = userEvent.setup()
    const client = new QueryClient()
    const probe = holdRefresh(client)
    // Typing previews every prefix; only the reads after the refusal count.
    let reads = 0
    const sent = serve({
      // Only the first read of the new split succeeds.
      preview: () => {
        if (sent.writes === 0) return Response.json(before)
        reads += 1
        return reads === 1 ? Response.json(emptied) : new Response(null, { status: 503 })
      },
      write: () => refusal("REFUND_SPLIT_CHANGED"),
    })
    open(client)
    await user.type(screen.getByLabelText("Refund *"), "1500")
    await screen.findByText(/Overpayment: .* → /)
    probe.hold()
    await user.click(submit())
    await waitFor(() => expect(sent.writes).toBe(1))
    // Time for a read that does not wait for the refresh.
    await new Promise((resolve) => setTimeout(resolve, 50))
    probe.release()

    await screen.findByText(`Kept afterwards: ${formatCzk(500)}.`)
    await waitFor(() => expect(client.isFetching()).toBe(0))
    expect(reads).toBe(1)
    expect(submit()).toBeEnabled()
    probe.unsubscribe()
  })

  /** Another query of the overview that the refresh waits for, until it is released. */
  const holdRefresh = (client: QueryClient) => {
    let isHeld = false
    let release: () => void = vi.fn()
    const unsubscribe = new QueryObserver(client, {
      queryKey: [...overviewKeys.all(), "probe"],
      queryFn: () => (isHeld ? new Promise<number>((resolve) => (release = () => resolve(2))) : 1),
    }).subscribe(vi.fn())
    return { hold: () => (isHeld = true), release: () => release(), unsubscribe }
  }

  it("does not close a later dialog when the refresh of the closed one ends", async () => {
    const user = userEvent.setup()
    const client = new QueryClient()
    const probe = holdRefresh(client)
    serve({
      preview: () => Response.json(changed),
      write: () => new Response(null, { status: 504 }),
    })
    const first = open(client)
    await user.type(screen.getByLabelText("Refund *"), "1500")
    await screen.findByText(/Overpayment: .* → /)
    await user.click(submit())
    const refresh = await screen.findByRole("button", { name: "Refresh overview" })
    probe.hold()
    await user.click(refresh)
    first.unmount()

    probe.release()
    await waitFor(() => expect(client.isFetching()).toBe(0))
    expect(first.onClose).not.toHaveBeenCalled()
    probe.unsubscribe()
  })

  it("does not preview again on a return to the tab while the saved refund refreshes", async () => {
    const user = userEvent.setup()
    const client = new QueryClient()
    const probe = holdRefresh(client)
    const sent = serve({
      preview: () => (sent.writes ? refusal("CANCELLATION_FEE_NOT_FOUND") : Response.json(changed)),
    })
    const { onClose } = open(client)
    await user.type(screen.getByLabelText("Refund *"), "1500")
    await screen.findByText(/Overpayment: .* → /)
    const before = sent.previews
    probe.hold()
    await user.click(submit())
    await waitFor(() => expect(sent.writes).toBe(1))

    focusManager.setFocused(false)
    focusManager.setFocused(true)
    await waitFor(() => expect(client.isFetching()).toBeGreaterThan(0))
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()

    probe.release()
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(sent.previews).toBe(before)
    focusManager.setFocused(undefined)
    probe.unsubscribe()
  })

  it("keeps the limit under the field after a submit and leaving the field", async () => {
    const user = userEvent.setup()
    let isRefused = false
    serve({
      preview: () =>
        isRefused
          ? refusal("CANCELLATION_FEE_REFUND_EXCEEDS_AVAILABLE", {
              overpaymentCzk: 500,
              retainedCzk: 500,
            })
          : Response.json(changed),
      write: () => {
        isRefused = true
        return refusal("REFUND_SPLIT_CHANGED")
      },
    })
    open()
    const field = screen.getByLabelText("Refund *")
    await user.type(field, "1500")
    await screen.findByText(/Overpayment: .* → /)
    await user.click(submit())
    const message = await screen.findByText(new RegExp(`together: ${formatCzk(1000)}`))

    await user.click(field)
    await user.tab()

    expect(message).toBeInTheDocument()
    expect(field).toHaveAttribute("aria-invalid", "true")
    expect(field.getAttribute("aria-describedby")?.split(" ")).toContain(message.id)
  })

  /** The balances the dialog was opened with, so the preview proves nothing outdated. */
  const unchanged = { ...changed, overpaymentCzk: 1000, retainedCzk: 2000 }
  const expectNoAmounts = () => {
    expect(screen.getByRole("dialog")).not.toHaveTextContent(`Overpayment: ${formatCzk(1000)}`)
    expect(screen.getByRole("dialog")).not.toHaveTextContent(`Kept: ${formatCzk(2000)}`)
  }

  it.each([
    ["an empty submit", 3000, "3500"],
    ["a lower limit than on opening", 2500, "2800"],
  ])("explains the limit after leaving the field (%s)", async (_, limit, amount) => {
    const user = userEvent.setup()
    respondOverLimit(limit - 1000, 1000)
    open()
    await user.click(submit())
    const field = screen.getByLabelText("Refund *")
    await user.type(field, amount)
    const message = await screen.findByText(new RegExp(`together: ${formatCzk(limit)}`))
    await user.tab()

    expect(message).toBeInTheDocument()
    expect(field).toHaveAttribute("aria-invalid", "true")
  })

  it("does not queue the refund when the connection drops after the preview", async () => {
    const user = userEvent.setup()
    let isHeld = false
    let release: () => void = vi.fn()
    const sent = serve({
      preview: () =>
        isHeld
          ? new Promise<Response>((resolve) => {
              release = () => resolve(Response.json(changed))
            })
          : Response.json(changed),
    })
    const { onClose } = open()
    await user.type(screen.getByLabelText("Refund *"), "1500")
    await screen.findByText(/Overpayment: .* → /)

    onlineManager.setOnline(false)
    await waitFor(() => expect(submit()).toBeDisabled())
    expect(splitLine()).not.toBeInTheDocument()
    await user.type(screen.getByLabelText("Refund *"), "{Enter}")

    isHeld = true
    const before = sent.previews
    onlineManager.setOnline(true)
    await waitFor(() => expect(sent.previews).toBeGreaterThan(before))
    // The split read before the drop is not enough to confirm.
    expect(submit()).toBeDisabled()
    release()
    await waitFor(() => expect(submit()).toBeEnabled())
    expect(sent.writes).toBe(0)

    onlineManager.setOnline(false)
    await user.click(screen.getByRole("button", { name: "Back" }))
    expect(onClose).toHaveBeenCalled()
  })

  it("checks the connection right before recording", async () => {
    const user = userEvent.setup()
    const sent = serve({ preview: () => Response.json(changed) })
    open()
    await user.type(screen.getByLabelText("Refund *"), "1500")
    await screen.findByText(/Overpayment: .* → /)
    // Offline before the screen could react to it.
    vi.spyOn(onlineManager, "isOnline").mockReturnValue(false)
    await user.click(submit())

    // Nothing sent and nothing waiting to be sent: the dialog is not pending.
    await waitFor(() => expect(screen.getByRole("button", { name: "Back" })).toBeEnabled())
    expect(sent.writes).toBe(0)
  })

  it.each([
    [
      "network error",
      () => Promise.reject(new TypeError("Failed to fetch")),
      "Your device is offline.",
    ],
    ["server error", () => new Response(null, { status: 500 }), "Something went wrong."],
  ])("says a failed refresh (%s) once and in words", async (_, failure, text) => {
    const user = userEvent.setup()
    let isDown = false
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    serve({
      preview: () => Response.json(changed),
      write: () => (isDown ? failure() : new Response(null, { status: 504 })),
    })
    const unsubscribe = new QueryObserver(client, {
      queryKey: [...overviewKeys.all(), "probe"],
      queryFn: () => (isDown ? api.get("probe").json() : Promise.resolve(1)),
    }).subscribe(vi.fn())
    const { onClose } = open(client)
    await user.type(screen.getByLabelText("Refund *"), "1500")
    await screen.findByText(/Overpayment: .* → /)
    await user.click(submit())
    const refresh = await screen.findByRole("button", { name: "Refresh overview" })
    isDown = true
    await user.click(refresh)

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(text))
    expect(screen.getAllByRole("alert")).toHaveLength(1)
    expect(screen.getByRole("dialog")).not.toHaveTextContent("probe")
    expect(onClose).not.toHaveBeenCalled()
    unsubscribe()
  })

  it("keeps outdated amounts away while the amount is retyped after a moved limit", async () => {
    const user = userEvent.setup()
    respondOverLimit(1500, 1000)
    open()
    const field = screen.getByLabelText("Refund *")
    await user.type(field, "2800")
    await screen.findByText(new RegExp(`together: ${formatCzk(2500)}`))
    await user.clear(field)

    expectNoAmounts()
  })

  it("keeps the amounts away after a refused write and a new amount", async () => {
    const user = userEvent.setup()
    serve({
      preview: () => Response.json(unchanged),
      write: () => refusal("REFUND_SPLIT_CHANGED"),
    })
    open()
    const field = screen.getByLabelText("Refund *")
    await user.type(field, "1500")
    await screen.findByText(/Overpayment: .* → /)
    await user.click(submit())
    await screen.findByRole("alert")
    await user.clear(field)

    expectNoAmounts()
  })

  it.each([
    ["a preview with other balances", () => Response.json(changed), /Overpayment: .* → /],
    ["a refused preview", () => refusal("CANCELLATION_FEE_NOT_FOUND"), /No kept amount/],
  ])("keeps the amounts away after %s and a new amount", async (_, preview, shown) => {
    const user = userEvent.setup()
    serve({ preview })
    open()
    const field = screen.getByLabelText("Refund *")
    await user.type(field, "1500")
    await screen.findByText(shown)
    await user.clear(field)

    expectNoAmounts()
  })

  it("starts over when closed and opened again", async () => {
    const user = userEvent.setup()
    const client = new QueryClient()
    const sent = serve({ preview: () => Response.json(changed) })
    const first = open(client)
    await user.type(screen.getByLabelText("Refund *"), "1500")
    await screen.findByText(/Overpayment: .* → /)
    await user.click(screen.getByRole("button", { name: "Back" }))
    expect(first.onClose).toHaveBeenCalled()
    first.unmount()

    open(client)
    const before = sent.previews
    expect(screen.getByLabelText("Refund *")).toHaveValue("")
    expect(splitLine()).not.toBeInTheDocument()
    await user.type(screen.getByLabelText("Refund *"), "1500")

    await screen.findByText(/Overpayment: .* → /)
    expect(sent.previews).toBeGreaterThan(before)
  })
})
