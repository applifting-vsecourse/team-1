import { computePaymentCorrectionPreview } from "./payment-correction-preview"

type PreviewTerm = Parameters<typeof computePaymentCorrectionPreview>[0]["terms"][number]
const term = (id: string, payments: { receiptId: string; amountCzk: number }[]): PreviewTerm => ({
  termId: id,
  applicationTermId: id,
  termNumber: Number(id),
  startsOn: new Date(`2027-07-${id.padStart(2, "0")}`),
  status: "CONFIRMED" as const,
  priceCzk: 1000,
  payments,
})

const timing = {
  paymentPeriod: { days: 10, changes: [] },
  previewedAt: new Date("2027-06-29T10:00:00Z"),
}

describe("computePaymentCorrectionPreview", () => {
  it("restores the original term debt and credits the selected term", () => {
    expect(
      computePaymentCorrectionPreview({
        ...timing,
        terms: [term("1", [{ receiptId: "original", amountCzk: 1000 }]), term("2", [])],
        receiptId: "original",
        termId: "2",
        amountCzk: 500,
        isRefund: false,
      }),
    ).toEqual({
      ok: true,
      preview: {
        amountOwedCzk: 1500,
        terms: [
          {
            termId: "1",
            newPaymentDueAt: new Date("2027-06-30T21:59:00Z"),
            owedCzk: 1000,
            allocatedCzk: 0,
            changeCzk: 1000,
          },
          { termId: "2", owedCzk: 500, allocatedCzk: 500, changeCzk: -500 },
        ],
      },
    })
  })

  it("reallocates a summary receipt without setting an overpayment off against another term (D-088)", () => {
    expect(
      computePaymentCorrectionPreview({
        ...timing,
        terms: [
          term("1", [{ receiptId: "other", amountCzk: 1500 }]),
          term("2", [{ receiptId: "original", amountCzk: 500 }]),
        ],
        receiptId: "original",
        amountCzk: 300,
        isRefund: false,
      }),
    ).toEqual({
      ok: true,
      preview: {
        amountOwedCzk: 200,
        terms: [
          { termId: "1", owedCzk: -500, allocatedCzk: 0, changeCzk: 0 },
          { termId: "2", owedCzk: 700, allocatedCzk: 300, changeCzk: 200 },
        ],
      },
    })
  })

  it("previews a refund against the overpayment after cancelling its original", () => {
    const terms = [
      term("1", [
        { receiptId: "other", amountCzk: 1500 },
        { receiptId: "original", amountCzk: -400 },
      ]),
    ]
    expect(
      computePaymentCorrectionPreview({
        ...timing,
        terms,
        receiptId: "original",
        termId: "1",
        amountCzk: 200,
        isRefund: true,
      }),
    ).toEqual({
      ok: true,
      preview: {
        amountOwedCzk: -300,
        terms: [{ termId: "1", owedCzk: -300, allocatedCzk: -200, changeCzk: -200 }],
      },
    })
    expect(
      computePaymentCorrectionPreview({
        ...timing,
        terms,
        receiptId: "original",
        termId: "1",
        amountCzk: 600,
        isRefund: true,
      }),
    ).toEqual({ ok: false, errorCode: "REFUND_EXCEEDS_OVERPAYMENT", maximum: 500 })
  })

  it("allows targeted corrections when the only term is archived", () => {
    const input = {
      ...timing,
      terms: [
        {
          ...term("1", [{ receiptId: "original", amountCzk: 1000 }]),
          status: "ARCHIVED" as const,
        },
      ],
      receiptId: "original",
      amountCzk: 800,
      isRefund: false,
    }
    expect(computePaymentCorrectionPreview(input)).toEqual({
      ok: false,
      errorCode: "VALIDATION_FAILED",
    })
    expect(computePaymentCorrectionPreview({ ...input, termId: "1" })).toEqual({
      ok: true,
      preview: {
        amountOwedCzk: 200,
        terms: [{ termId: "1", owedCzk: 200, allocatedCzk: 800, changeCzk: 200 }],
      },
    })
  })

  it("rejects an unknown term and a refund without a term", () => {
    const input = { ...timing, terms: [term("1", [])], receiptId: "original", amountCzk: 100 }
    expect(
      computePaymentCorrectionPreview({ ...input, termId: "foreign", isRefund: false }),
    ).toEqual({ ok: false, errorCode: "PAYMENT_TERM_NOT_IN_APPLICATION" })
    expect(computePaymentCorrectionPreview({ ...input, isRefund: true })).toEqual({
      ok: false,
      errorCode: "REFUND_TERM_REQUIRED",
    })
  })
})
