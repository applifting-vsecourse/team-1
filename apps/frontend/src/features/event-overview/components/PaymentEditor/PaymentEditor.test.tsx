import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { HTTPError, NetworkError } from "ky"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { AppToaster } from "@/components/atoms/AppToaster"
import { i18n } from "@/i18n"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"
import { footerButtonNames } from "@/test/dialog-footer"

import type {
  PaymentApplication,
  PaymentBankCandidate,
} from "@/features/event-overview/api/payments"
import { PaymentEditor } from "@/features/event-overview/components/PaymentEditor/PaymentEditor"

const { recordPayment, recordRefund, fetchBankCandidates, fetchPreview } = vi.hoisted(() => ({
  fetchPreview:
    vi.fn<
      (
        amountCzk: number,
        termId?: string,
      ) => Promise<import("@/features/event-overview/api/payments").PaymentPreview>
    >(),
  recordPayment: vi.fn(),
  recordRefund: vi.fn(),
  fetchBankCandidates:
    vi.fn<
      (amountCzk?: number, termId?: string) => Promise<{ transactions: PaymentBankCandidate[] }>
    >(),
}))
vi.mock(import("@/features/event-overview/api/payments"), async (importOriginal) => {
  const original = await importOriginal()
  return {
    ...original,
    recordPayment,
    recordRefund,
    paymentPreviewQueryOptions: (applicationId: string, amountCzk?: number, termId?: string) => ({
      ...original.paymentPreviewQueryOptions(applicationId, amountCzk, termId),
      queryFn: () => fetchPreview(amountCzk!, termId),
    }),
    paymentBankCandidatesQueryOptions: (
      applicationId: string,
      amountCzk?: number,
      termId?: string,
    ) => ({
      ...original.paymentBankCandidatesQueryOptions(applicationId, amountCzk, termId),
      queryFn: () => fetchBankCandidates(amountCzk, termId),
    }),
  }
})

const bankCandidate = {
  id: "bank1",
  bookedOn: "2026-11-18",
  amountCents: 689950,
  counterpartyName: "Petr Test",
  message: "Camp",
  variableSymbol: "12001",
  differenceCents: -50,
  isSummary: false,
}

const application: PaymentApplication = {
  id: "a1",
  eventId: "e1",
  eventName: "Camp",
  bankAccount: "123456789/0000",
  firstName: "Adam",
  lastName: "Test",
  individualAccommodation: false,
  accommodationRequest: null,
  code: "C-0047",
  birthDate: "2011-05-04",
  gender: "MALE",
  email: "eva.mala@example.cz",
  phone: "+420777123456",
  pronouns: null,
  isEditable: true,
  nextReminderAttemptInMs: null,
  paymentReminderDisabledAt: null,
  paymentReminderDisabledByName: null,
  terms: [
    {
      termId: "t1",
      termNumber: 1,
      name: null,
      variableSymbol: "12001",
      owedCzk: 6900,
      dueCzk: 6900,
      paidCzk: 0,
      refundableCzk: 0,
      retainedCzk: 0,
      retainedOn: null,
      paymentStatus: "UNPAID",
      paymentDueAt: null,
      paymentReminderSentAt: null,
      paymentReminderDeliveredAt: null,
      paymentReminderSentByName: null,
      status: "CONFIRMED",
      priceCzk: 6900,
      startsOn: "2027-07-12",
      endsOn: "2027-07-18",
    },
  ],
  payments: [],
  amountDueCzk: 6900,
  amountPaidCzk: 0,
  amountOwedCzk: 6900,
  payableCzk: 6900,
  refundableTermId: null,
}
const secondTerm: PaymentApplication["terms"][number] = {
  termId: "t2",
  termNumber: 2,
  name: "Letní termín 2",
  variableSymbol: "12002",
  owedCzk: 700,
  dueCzk: 5600,
  paidCzk: 4900,
  refundableCzk: 0,
  retainedCzk: 0,
  retainedOn: null,
  paymentStatus: "PARTIALLY_PAID",
  paymentDueAt: null,
  paymentReminderSentAt: null,
  paymentReminderDeliveredAt: null,
  paymentReminderSentByName: null,
  status: "CONFIRMED",
  priceCzk: 5600,
  startsOn: "2027-07-19",
  endsOn: "2027-07-25",
}
/** Stands in for the server: what it would answer for a debt of `owed` CZK. */
const previewAgainst =
  (owed: number, paid = 0, isSummary = true) =>
  (amount: number) =>
    Promise.resolve({
      paidCzk: paid + amount,
      debtCzk: Math.max(0, owed - amount),
      overpaymentCzk: Math.max(0, amount - owed),
      isOverpaymentIncrease: isSummary && amount > owed,
    })
const label = "Amount *"
function setup(paidCzk = 0, initialType?: "refund", hasPreselectedTerm = false) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  const invalidate = vi.spyOn(client, "invalidateQueries")
  const onClose = vi.fn()
  const owed = hasPreselectedTerm ? 6900 - paidCzk : Math.max(0, 6900 - paidCzk)
  fetchPreview.mockImplementation(previewAgainst(owed, paidCzk, !hasPreselectedTerm))
  render(
    <QueryClientProvider client={client}>
      <PaymentEditor
        application={{
          ...application,
          terms: [
            {
              ...application.terms[0]!,
              owedCzk: 6900 - paidCzk,
              dueCzk: 6900,
              paidCzk,
              refundableCzk: Math.max(0, paidCzk - 6900),
              retainedCzk: 0,
              retainedOn: null,
            },
          ],
          refundableTermId: paidCzk > 6900 ? "t1" : null,
          amountPaidCzk: paidCzk,
          amountOwedCzk: 6900 - paidCzk,
          payableCzk: Math.max(0, 6900 - paidCzk),
        }}
        term={
          hasPreselectedTerm
            ? {
                ...application.terms[0]!,
                owedCzk: 6900 - paidCzk,
                paidCzk,
                refundableCzk: Math.max(0, paidCzk - 6900),
                retainedCzk: 0,
                retainedOn: null,
              }
            : undefined
        }
        initialType={initialType}
        onClose={onClose}
      />
    </QueryClientProvider>,
  )
  return { user: userEvent.setup(), onClose, invalidate, client }
}
beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {
        return undefined
      }
      unobserve() {
        return undefined
      }
      disconnect() {
        return undefined
      }
    },
  )
  vi.clearAllMocks()
  recordPayment.mockResolvedValue(undefined)
  fetchBankCandidates.mockResolvedValue({ transactions: [] })
  fetchPreview.mockImplementation(previewAgainst(6900))
})

describe("PaymentEditor", () => {
  it("preselects a single bank match and confirms closure with the statement amount", async () => {
    fetchBankCandidates.mockResolvedValue({ transactions: [bankCandidate] })
    const success = vi.spyOn(notify, "success")
    const { user, onClose } = setup(0, undefined, true)
    const match = await screen.findByRole("checkbox", { name: "Mark as resolved" })
    expect(match).toBeChecked()

    await user.click(screen.getByRole("button", { name: "Record payment" }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(fetchBankCandidates).toHaveBeenCalledWith(6900, "t1")
    expect(recordPayment).toHaveBeenCalledWith("a1", expect.any(String), 6900, "t1", "bank1")
    expect(success).toHaveBeenCalledWith(
      "Payment recorded",
      expect.stringMatching(/6,899.50.*resolved/),
    )
  })

  it("can record a payment without closing its single bank match", async () => {
    fetchBankCandidates.mockResolvedValue({ transactions: [bankCandidate] })
    const { user, onClose } = setup()
    await user.click(await screen.findByRole("checkbox", { name: "Mark as resolved" }))
    await user.click(screen.getByRole("button", { name: "Record payment" }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(recordPayment).toHaveBeenCalledWith("a1", expect.any(String), 6900)
  })

  it("keeps a bank match unchecked after changing the payment amount", async () => {
    fetchBankCandidates.mockImplementation((amountCzk) =>
      Promise.resolve({
        transactions:
          amountCzk === 6900 || amountCzk === 6901
            ? [{ ...bankCandidate, amountCents: 690050 }]
            : [],
      }),
    )
    const { user, onClose } = setup(0, undefined, true)
    await user.click(await screen.findByRole("checkbox", { name: "Mark as resolved" }))
    await user.click(screen.getByRole("radio", { name: "Record another amount" }))
    const input = screen.getByLabelText(label)
    await user.clear(input)
    await user.type(input, "6901")

    expect(await screen.findByRole("checkbox", { name: "Mark as resolved" })).not.toBeChecked()
    await user.click(screen.getByRole("button", { name: "Record payment" }))

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(recordPayment).toHaveBeenCalledWith("a1", expect.any(String), 6901, "t1")
  })

  it("keeps a declined candidate unchecked when changing the term leaves only that candidate", async () => {
    fetchBankCandidates.mockImplementation((_amountCzk, termId) =>
      Promise.resolve({
        transactions: termId
          ? [bankCandidate]
          : [bankCandidate, { ...bankCandidate, id: "bank2", counterpartyName: "Lenka Test" }],
      }),
    )
    const { user, onClose } = setup()
    await user.click(await screen.findByRole("radio", { name: /Lenka Test/ }))
    await user.click(screen.getByRole("radio", { name: "Do not resolve any payment" }))
    await user.click(screen.getByRole("combobox", { name: "Term" }))
    await user.click(screen.getByRole("option", { name: /Jul 2027/ }))

    expect(await screen.findByRole("checkbox", { name: "Mark as resolved" })).not.toBeChecked()
    await user.click(screen.getByRole("button", { name: "Record payment" }))

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(recordPayment).toHaveBeenCalledWith("a1", expect.any(String), 6900, "t1")
  })

  it("preselects a different single candidate after an earlier candidate was declined", async () => {
    fetchBankCandidates.mockImplementation((amountCzk) =>
      Promise.resolve({
        transactions:
          amountCzk === 1444
            ? [
                {
                  ...bankCandidate,
                  id: "bank2",
                  amountCents: 144350,
                  counterpartyName: "Lenka Test",
                },
              ]
            : amountCzk === 6900
              ? [bankCandidate]
              : [],
      }),
    )
    const { user, onClose } = setup(0, undefined, true)
    await user.click(await screen.findByRole("checkbox", { name: "Mark as resolved" }))
    await user.click(screen.getByRole("radio", { name: "Record another amount" }))
    const input = screen.getByLabelText(label)
    await user.clear(input)
    await user.type(input, "1444")

    expect(await screen.findByRole("checkbox", { name: "Mark as resolved" })).toBeChecked()
    await user.click(screen.getByRole("button", { name: "Record payment" }))

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(recordPayment).toHaveBeenCalledWith("a1", expect.any(String), 1444, "t1", "bank2")
  })

  it("requires a choice for multiple bank matches and submits the selected transaction", async () => {
    fetchBankCandidates.mockResolvedValue({
      transactions: [
        bankCandidate,
        { ...bankCandidate, id: "bank2", counterpartyName: "Lenka Test", isSummary: true },
      ],
    })
    const { user, onClose } = setup()
    const none = await screen.findByRole("radio", { name: "Do not resolve any payment" })
    expect(none).toBeChecked()

    await user.click(screen.getByRole("radio", { name: /Lenka Test/ }))
    await user.click(screen.getByRole("button", { name: "Record payment" }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(recordPayment).toHaveBeenCalledWith("a1", expect.any(String), 6900, undefined, "bank2")
  })

  it("puts Cancel before the main action (#757)", () => {
    setup(7400)
    const names = footerButtonNames()
    expect(names).toHaveLength(2)
    expect(names[0]).toMatch(/Cancel/)
  })
  it("defaults to refunding the whole overpayment and supports partial refunds", async () => {
    const { user, onClose } = setup(7400)
    await user.click(screen.getByRole("radio", { name: "Refund" }))
    const input = screen.getByLabelText("Amount *")
    expect(input).toHaveValue("500")
    expect(input).toHaveAccessibleDescription("Recording a refund does not send money.")
    expect(screen.getByText("After saving").nextSibling).toHaveTextContent(/Overpayment: .*0/)
    await user.clear(input)
    await user.type(input, "200")
    expect(screen.getByText("After saving").nextSibling).toHaveTextContent(/Overpayment: .*300/)
    await user.click(screen.getByRole("button", { name: "Record refund" }))
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(recordRefund).toHaveBeenCalledWith("a1", expect.any(String), 200, "t1")
    expect(recordPayment).not.toHaveBeenCalled()
  })

  it.each(["0", "-1", "0.5", ""])("blocks invalid refund %s", async (value) => {
    const { user } = setup(7400)
    await user.click(screen.getByRole("radio", { name: "Refund" }))
    const input = screen.getByLabelText("Amount *")
    await user.clear(input)
    if (value) await user.type(input, value)
    await user.click(screen.getByRole("button", { name: "Record refund" }))
    expect(screen.getByRole("alert")).toHaveTextContent(/Enter a positive whole amount.*500/)
    expect(recordRefund).not.toHaveBeenCalled()
  })

  it("explains an unavailable refund and prevents submission while the payment remains available", async () => {
    const { user } = setup(3000)
    await user.click(screen.getByRole("radio", { name: "Refund" }))
    expect(screen.getByRole("status")).toHaveTextContent(
      "No refund to record: no term is overpaid.",
    )
    expect(screen.queryByRole("combobox")).toBeNull()
    expect(screen.queryByRole("textbox")).toBeNull()
    const submit = screen.getByRole("button", { name: "Confirm" })
    expect(submit).toBeDisabled()
    await user.click(submit)
    expect(recordRefund).not.toHaveBeenCalled()
    await user.click(screen.getByRole("radio", { name: "Payment" }))
    expect(screen.getByRole("button", { name: /Record payment/ })).toBeEnabled()
  })

  it("offers the refund for the term the backend names, with its overpayment as the limit", async () => {
    const { user } = setup(7400)
    await user.click(screen.getByRole("radio", { name: "Refund" }))
    expect(screen.getByRole("combobox", { name: "Term *" })).toHaveTextContent(/Jul 2027/)
    expect(screen.getByText(/you can refund at most/)).toHaveTextContent(/Jul 2027.*500/)
    expect(screen.getByRole("heading", { name: "Record refund" })).toBeInTheDocument()
  })

  it.each([true, false])(
    "opens on the refund of the overpayment, preselected (term passed: %s)",
    async (hasPreselectedTerm) => {
      const { user, onClose } = setup(7400, "refund", hasPreselectedTerm)
      expect(screen.getByRole("heading", { name: "Record refund" })).toBeInTheDocument()
      expect(screen.getByRole("radio", { name: "Refund" })).toBeChecked()
      expect(screen.getByLabelText("Amount *")).toHaveValue("500")
      expect(screen.getByText("After saving").nextSibling).toHaveTextContent(/Overpayment: .*0/)
      await user.click(screen.getByRole("button", { name: "Record refund" }))
      await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
      expect(recordRefund).toHaveBeenCalledWith("a1", expect.any(String), 500, "t1")
    },
  )

  it("records a payment for the term chosen in the dialog", async () => {
    const { user } = setup(3000)
    await user.click(screen.getByRole("combobox", { name: "Term" }))
    await user.click(screen.getByRole("option", { name: /Jul 2027/ }))
    await user.click(screen.getByRole("button", { name: "Record payment" }))
    await waitFor(() =>
      expect(recordPayment).toHaveBeenCalledWith("a1", expect.any(String), 3900, "t1"),
    )
  })

  it("says the refund exceeds the overpayment, apart from other invalid values", async () => {
    const { user } = setup(7400)
    await user.click(screen.getByRole("radio", { name: "Refund" }))
    const input = screen.getByLabelText("Amount *")
    await user.clear(input)
    await user.type(input, "501")
    await user.click(screen.getByRole("button", { name: "Record refund" }))
    expect(screen.getByRole("alert")).toHaveTextContent(/must not exceed the overpayment of.*500/)
    await user.clear(input)
    await user.type(input, "0")
    await user.click(screen.getByRole("button", { name: "Record refund" }))
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a positive whole amount")
    expect(screen.queryByText(/Overpayment:/)).not.toBeInTheDocument()
  })

  it("shows a refund the server rejected as an alert with its message", async () => {
    recordRefund.mockRejectedValueOnce(new Error("The term does not belong to this application."))
    const { user } = setup(7400)
    await user.click(screen.getByRole("radio", { name: "Refund" }))
    await user.click(screen.getByRole("button", { name: "Record refund" }))
    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent("The refund could not be recorded")
    expect(alert).toHaveTextContent("The term does not belong to this application.")
  })

  it("refreshes the overview before another refund can be recorded after a lost response", async () => {
    recordRefund.mockRejectedValueOnce(
      new NetworkError(new Request("https://example.test/payment")),
    )
    const { user, onClose } = setup(7400)
    await user.click(screen.getByRole("radio", { name: "Refund" }))
    await user.click(screen.getByRole("button", { name: "Record refund" }))
    const refresh = await screen.findByRole("button", { name: "Refresh overview" })
    expect(screen.queryByRole("button", { name: "Record refund" })).not.toBeInTheDocument()
    await user.click(refresh)
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(recordRefund).toHaveBeenCalledOnce()
  })

  it("names a term by its name and dates in the choice", async () => {
    const { user } = setup(3000)
    await user.click(screen.getByRole("combobox", { name: "Term" }))
    expect(screen.getByRole("option", { name: /Jul 2027/ })).toBeInTheDocument()
  })

  it("defaults to settling the balance and sends the amount shown on the button", async () => {
    const { user, onClose, invalidate } = setup()
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByText("After saving, debt").nextSibling).toHaveTextContent(/0/),
    )
    await user.click(screen.getByRole("button", { name: /^Record payment/ }))
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(recordPayment).toHaveBeenCalledWith("a1", expect.any(String), 6900)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["eventOverview"] })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["participant", "applications"] })
  })

  it("offers to settle only the outstanding balance without an amount field", async () => {
    const { user } = setup(3000)
    expect(screen.queryByLabelText(label)).not.toBeInTheDocument()
    expect(screen.getByRole("radio", { name: /Pay the remaining.*3,900/ })).toBeChecked()
    expect(screen.getByRole("button", { name: "Record payment" })).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: /^Record payment/ }))
    await waitFor(() => expect(recordPayment).toHaveBeenCalledWith("a1", expect.any(String), 3900))
  })

  it.each(["1000", "1 000", "1,000"])(
    "adds a new instalment %s on top of previous payments",
    async (value) => {
      const { user } = setup(3000)
      await user.click(screen.getByRole("radio", { name: "Record another amount" }))
      await user.type(screen.getByLabelText(label), value)
      await waitFor(() =>
        expect(screen.getByText("After saving, debt").nextSibling).toHaveTextContent(/2,900/),
      )
      await user.click(screen.getByRole("button", { name: /^Record payment/ }))
      await waitFor(() =>
        expect(recordPayment).toHaveBeenCalledWith("a1", expect.any(String), 1000),
      )
    },
  )

  it("requires an explicit amount when the application is fully paid and previews an overpayment", async () => {
    const { user } = setup(6900)
    const amount = screen.getByLabelText("Amount *")
    expect(amount).not.toHaveAttribute("aria-describedby")
    await user.click(screen.getByRole("button", { name: /^Record payment/ }))
    expect(recordPayment).not.toHaveBeenCalled()
    expect(amount).toHaveAccessibleDescription("Enter a positive whole amount in CZK.")
    await user.type(amount, "500")
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/Overpayment increase:.*500/),
    )
    expect(screen.getByRole("alert")).toHaveTextContent("Payment exceeds the remaining balance")
    // The amount is said once, by the warning.
    expect(screen.queryByText(/^Overpayment increase CZK/)).not.toBeInTheDocument()
    expect(screen.getAllByText(/CZK\s500$/)).toHaveLength(1)
    await user.click(screen.getByRole("button", { name: /^Record payment/ }))
    await waitFor(() => expect(recordPayment).toHaveBeenCalledWith("a1", expect.any(String), 500))
  })

  it.each(["0", "-1", "0.5", "0,5", "abc", "2147483648"])(
    "rejects %s without recording a receipt",
    async (value) => {
      const { user } = setup()
      await user.click(screen.getByRole("radio", { name: "Record another amount" }))
      await user.type(screen.getByLabelText(label), value)
      await user.click(screen.getByRole("button", { name: /^Record payment/ }))
      expect(screen.getByRole("alert")).toHaveTextContent("Enter a positive whole amount in CZK.")
      expect(screen.queryByText("After saving, debt")).not.toBeInTheDocument()
      expect(recordPayment).not.toHaveBeenCalled()
    },
  )

  it("keeps the entered payment and offers a refresh after a server failure", async () => {
    recordPayment.mockRejectedValueOnce(
      new HTTPError(
        new Response(null, { status: 500 }),
        new Request("https://example.test/payment"),
        {} as ConstructorParameters<typeof HTTPError>[2],
      ),
    )
    const { user } = setup(3000)
    await user.click(screen.getByRole("radio", { name: "Record another amount" }))
    await user.type(screen.getByLabelText(label), "1234")
    await user.click(screen.getByRole("button", { name: /^Record payment/ }))
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We don’t know whether the payment was recorded. Refresh the overview and check the payment.",
    )
    expect(screen.getByLabelText(label)).toHaveValue("1234")
    expect(screen.getByRole("button", { name: "Refresh overview" })).toBeEnabled()
    expect(screen.queryByRole("button", { name: /^Record payment/ })).not.toBeInTheDocument()
  })

  it("keeps a stable submission id on retry so a lost response cannot duplicate a receipt", async () => {
    recordPayment.mockRejectedValueOnce(new Error("Payment could not be saved"))
    const { user, onClose } = setup()
    await user.click(screen.getByRole("button", { name: /^Record payment/ }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Payment could not be saved")
    const requestId: unknown = recordPayment.mock.calls[0]?.[1]
    expect(onClose).not.toHaveBeenCalled()
    await user.click(screen.getByRole("button", { name: /^Record payment/ }))
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(recordPayment).toHaveBeenLastCalledWith("a1", requestId, 6900)
  })

  it("Back makes no request and submit is disabled while saving", async () => {
    const { user, onClose } = setup()
    await user.click(screen.getByRole("button", { name: "Cancel" }))
    expect(onClose).toHaveBeenCalledOnce()
    expect(recordPayment).not.toHaveBeenCalled()
    recordPayment.mockReturnValue(new Promise(vi.fn()))
    await user.click(screen.getByRole("button", { name: /^Record payment/ }))
    expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled()
    expect(screen.getByRole("radio", { name: "Record another amount" })).toBeDisabled()
  })

  it("requires a custom amount and can switch back to settling the balance", async () => {
    const { user } = setup(3000)
    await user.click(screen.getByRole("radio", { name: "Record another amount" }))
    await user.click(screen.getByRole("button", { name: /^Record payment/ }))
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a positive whole amount in CZK.")
    expect(recordPayment).not.toHaveBeenCalled()
    await user.type(screen.getByLabelText(label), "1000")
    expect(screen.getByRole("button", { name: "Record payment" })).toBeInTheDocument()
    await user.click(screen.getByRole("radio", { name: /Pay the remaining/ }))
    expect(screen.queryByLabelText(label)).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Record payment" }))
    await waitFor(() => expect(recordPayment).toHaveBeenCalledWith("a1", expect.any(String), 3900))
  })

  it("warns immediately when the entered amount exceeds the debt and removes the warning when corrected", async () => {
    const { user } = setup(3000)
    await user.click(screen.getByRole("radio", { name: "Record another amount" }))
    const input = screen.getByLabelText(label)
    await user.type(input, "3900")
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    await user.clear(input)
    await user.type(input, "4400")
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/Overpayment increase:.*500/),
    )
    // An empty wrapper after the warning would double the gap in the form.
    expect(screen.getByRole("alert").nextElementSibling).not.toBeEmptyDOMElement()
    expect(recordPayment).not.toHaveBeenCalled()
    await user.clear(input)
    await user.type(input, "4000")
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/Overpayment increase:.*100/),
    )
    await user.clear(input)
    await user.type(input, "3900")
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument())
    await waitFor(() =>
      expect(screen.getByText("After saving, debt").nextSibling).toHaveTextContent(/0/),
    )
  })

  it("adds to an existing overpayment but records only the amount of the new receipt", async () => {
    const { user } = setup(7400)
    expect(screen.queryByRole("radio", { name: /Pay the remaining/ })).not.toBeInTheDocument()
    await user.type(screen.getByLabelText(label), "200")
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/Overpayment increase:.*200/),
    )
    await user.click(screen.getByRole("button", { name: "Record payment" }))
    await waitFor(() => expect(recordPayment).toHaveBeenCalledWith("a1", expect.any(String), 200))
  })
  it("pays one term only: its own amounts, the term in the title and its id in the request", async () => {
    fetchPreview.mockImplementation(previewAgainst(700, 4900, false))
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    const onClose = vi.fn()
    render(
      <QueryClientProvider client={client}>
        <PaymentEditor
          application={{
            ...application,
            terms: [application.terms[0]!, secondTerm],
            amountDueCzk: 12500,
            amountPaidCzk: 4900,
            amountOwedCzk: 7600,
            payableCzk: 7600,
          }}
          term={secondTerm}
          onClose={onClose}
        />
      </QueryClientProvider>,
    )
    const user = userEvent.setup()

    expect(screen.getByRole("dialog")).toHaveTextContent("19–25 Jul 2027")
    expect(screen.getByText("Amount due").nextSibling).toHaveTextContent("5,600")
    expect(screen.getByText("Paid so far").nextSibling).toHaveTextContent("4,900")
    expect(screen.getByText("Left to pay").nextSibling).toHaveTextContent("700")
    expect(screen.getByRole("radio", { name: /Pay the remaining.*700/ })).toBeChecked()
    expect((await screen.findByText("After saving")).nextSibling).toHaveTextContent(
      /Paid: CZK 4,900 → CZK 5,600 · Debt: CZK 0/,
    )

    await user.click(screen.getByRole("button", { name: "Record payment" }))
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(recordPayment).toHaveBeenCalledWith("a1", expect.any(String), 700, "t2")
  })
})

describe("PaymentEditor debt across terms", () => {
  it("shows the payable debt, not the net balance, when another term is overpaid", () => {
    const overpaid = { ...secondTerm, owedCzk: -500, paidCzk: 6100, refundableCzk: 500 }
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PaymentEditor
          application={{
            ...application,
            terms: [{ ...application.terms[0]!, owedCzk: 2900 }, overpaid],
            amountOwedCzk: 2400,
            payableCzk: 2900,
          }}
          isFromPayments
          onClose={vi.fn()}
        />
      </QueryClientProvider>,
    )
    expect(screen.getByText(/Debt: .*2,900/)).toBeInTheDocument()
    expect(screen.queryByText("Payment exceeds the remaining balance")).not.toBeInTheDocument()
  })

  it("names the surplus of a summary payment as an increase of the overpayment", async () => {
    fetchPreview.mockImplementation(previewAgainst(2900))
    const overpaid = { ...secondTerm, owedCzk: -500, paidCzk: 6100, refundableCzk: 500 }
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PaymentEditor
          application={{
            ...application,
            terms: [{ ...application.terms[0]!, owedCzk: 2900 }, overpaid],
            amountOwedCzk: 2400,
            payableCzk: 2900,
          }}
          isFromPayments
          onClose={vi.fn()}
        />
      </QueryClientProvider>,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole("radio", { name: "Record another amount" }))
    await user.type(screen.getByLabelText("Amount *"), "3000")
    // The surplus lands on the last confirmed term, which already holds 500: not "overpayment 100".
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/Overpayment increase:.*100/),
    )
    expect(fetchPreview).toHaveBeenLastCalledWith(3000, undefined)
    expect(screen.queryByText(/^Overpayment increase CZK/)).not.toBeInTheDocument()
  })
})

describe("PaymentEditor server preview", () => {
  it("never shows the amount of the previous input while the next one is loading", async () => {
    const { user } = setup(3000)
    await user.click(screen.getByRole("radio", { name: "Record another amount" }))
    await user.type(screen.getByLabelText(label), "1000")
    await waitFor(() =>
      expect(screen.getByText("After saving, debt").nextSibling).toHaveTextContent(/2,900/),
    )
    fetchPreview.mockReturnValue(new Promise(vi.fn()))
    await user.type(screen.getByLabelText(label), "0")
    expect(screen.getByText("After saving, debt").nextSibling).toHaveTextContent("…")
  })

  it("drops the overpayment warning while the preview of a changed amount is loading", async () => {
    const { user } = setup(3000)
    await user.click(screen.getByRole("radio", { name: "Record another amount" }))
    await user.type(screen.getByLabelText(label), "4000")
    await screen.findByRole("alert")
    fetchPreview.mockReturnValue(new Promise(vi.fn()))
    await user.type(screen.getByLabelText(label), "{Backspace}")
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.getByText("After saving, debt").nextSibling).toHaveTextContent("…")
  })

  it("hides the preview and the warning when refreshing the same amount fails", async () => {
    const { user, client } = setup(3000)
    await user.click(screen.getByRole("radio", { name: "Record another amount" }))
    await user.type(screen.getByLabelText(label), "4000")
    await screen.findByRole("alert")
    fetchPreview.mockRejectedValue(new Error("preview down"))
    await act(() => client.refetchQueries())
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument())
    expect(screen.queryByText(/After saving/)).not.toBeInTheDocument()
  })

  it("records the payment when the preview fails", async () => {
    const { user, onClose } = setup()
    fetchPreview.mockRejectedValue(new Error("preview down"))
    await user.click(screen.getByRole("radio", { name: "Record another amount" }))
    await user.type(screen.getByLabelText(label), "500")
    await waitFor(() => expect(fetchPreview).toHaveBeenLastCalledWith(500, undefined))
    expect(screen.queryByText("After saving, debt")).not.toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Record payment" }))
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(recordPayment).toHaveBeenCalledWith("a1", expect.any(String), 500)
  })
})

describe("PaymentEditor confirmation toast", () => {
  afterEach(async () => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    await i18n.changeLanguage("en")
  })

  it("names only the total of a summary payment over several terms", async () => {
    const success = vi.spyOn(notify, "success")
    const onClose = vi.fn()
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PaymentEditor
          application={{
            ...application,
            terms: [application.terms[0]!, secondTerm],
            amountDueCzk: 12500,
            amountPaidCzk: 4900,
            amountOwedCzk: 7600,
            payableCzk: 7600,
          }}
          onClose={onClose}
        />
      </QueryClientProvider>,
    )
    await userEvent.click(screen.getByRole("button", { name: "Record payment" }))
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(success).toHaveBeenCalledExactlyOnceWith(`Payment recorded: ${formatCzk(7600)}`)
  })

  it("confirms a refund with its amount", async () => {
    const success = vi.spyOn(notify, "success")
    const { user, onClose } = setup(7400, "refund")
    await user.click(screen.getByRole("button", { name: "Record refund" }))
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(success).toHaveBeenCalledExactlyOnceWith(`Refund recorded: ${formatCzk(500)}`)
  })

  it("keeps the dialog open with an Alert and shows no toast when saving fails", async () => {
    const success = vi.spyOn(notify, "success")
    recordPayment.mockRejectedValueOnce(new Error("Payment could not be saved"))
    const { user, onClose } = setup()
    await user.click(screen.getByRole("button", { name: /^Record payment/ }))
    const alert = await screen.findByRole("alert")
    expect(alert).toHaveAttribute("data-slot", "alert")
    expect(alert).toHaveTextContent("Payment could not be saved")
    expect(onClose).not.toHaveBeenCalled()
    expect(success).not.toHaveBeenCalled()
  })

  it.each([
    ["en", "Record payment", "Payment recorded"],
    ["cs", "Zapsat platbu", "Platba zapsána"],
  ])("announces the toast to screen readers (%s)", async (language, button, title) => {
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    await i18n.changeLanguage(language)
    render(<AppToaster />)
    // An amount no other test records: Sonner keeps earlier toasts in a global store.
    const { user } = setup(1)
    await user.click(screen.getByRole("button", { name: button }))
    const toast = await screen.findByText(`${title}: ${formatCzk(6899)}`, {
      normalizer: (text) => text,
    })
    expect(toast.closest("[aria-live]")).toHaveAttribute("aria-live", "polite")
  })
})
