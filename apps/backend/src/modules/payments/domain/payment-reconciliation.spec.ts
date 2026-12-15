import {
  canReopenReconciliation,
  isManualReceiptId,
  reconciliationCandidate,
  reconciliationWindow,
} from "./payment-reconciliation"

describe("bank statement reconciliation", () => {
  // It is already March 29 in Prague. Both ends are dates, including across the DST change.
  const window = reconciliationWindow(1444, new Date("2026-03-28T23:30:00Z"))
  const row = {
    id: "bank",
    amountCents: 144350,
    bookedOn: new Date("2026-03-29"),
    currency: "CZK",
    variableSymbol: "0000049001",
    counterpartyName: "Example payer",
    message: null,
  }
  const term = { applicationNumber: 49, termNumbers: [1] }
  const summary = { applicationNumber: 49, termNumbers: [1, 2] }

  it("recognizes fractional CZK and normalizes leading zeros when comparing the VS", () => {
    expect(reconciliationCandidate(row, term, window)).toMatchObject({
      bookedOn: "2026-03-29",
      differenceCents: -50,
      isSummary: false,
    })
  })

  it.each([
    ["2026-03-14", 144_400, false],
    ["2026-03-15", 144_300, true],
    ["2026-04-12", 144_500, true],
    ["2026-04-13", 144_400, false],
    ["2026-03-29", 144_299, false],
    ["2026-03-29", 144_501, false],
  ])(
    "accepts date %s and amount %d only inside the inclusive limits",
    (day, amountCents, accepted) => {
      expect(
        !!reconciliationCandidate({ ...row, bookedOn: new Date(day), amountCents }, term, window),
      ).toBe(accepted)
    },
  )

  it("offers a summary symbol for a term or an application-wide payment", () => {
    const summaryRow = { ...row, variableSymbol: "49000" }
    expect(reconciliationCandidate(summaryRow, term, window)).toMatchObject({ isSummary: true })
    expect(reconciliationCandidate(summaryRow, summary, window)).not.toBeNull()
    expect(reconciliationCandidate(row, summary, window)).not.toBeNull()
    expect(reconciliationCandidate({ ...row, variableSymbol: "49003" }, summary, window)).toBeNull()
    expect(reconciliationCandidate({ ...row, variableSymbol: "49002" }, term, window)).toBeNull()
  })

  it.each([
    { currency: "EUR" },
    { variableSymbol: null },
    { variableSymbol: "50001" },
    { variableSymbol: "49.001" },
  ])("rejects a row with an unusable currency or symbol (%j)", (change) => {
    expect(reconciliationCandidate({ ...row, ...change }, term, window)).toBeNull()
  })
})

describe("reopening a reconciled statement payment", () => {
  it("recognizes manual receipt ids separately from import and assignment receipts", () => {
    const receiptId = "2fcaf36a-8788-4c13-aa8b-238adb6ffe70"
    expect(isManualReceiptId(receiptId)).toBe(true)
    expect(isManualReceiptId(`bank-manual:${receiptId}`)).toBe(false)
    expect(isManualReceiptId(`bank:${receiptId}`)).toBe(false)
  })

  it("reopens a matched row only if its original unmatched reason is available", () => {
    expect(canReopenReconciliation({ status: "MATCHED", reason: "AMOUNT_NOT_WHOLE" })).toBe(true)
    expect(canReopenReconciliation({ status: "MATCHED", reason: null })).toBe(false)
    expect(canReopenReconciliation({ status: "UNMATCHED", reason: "AMOUNT_NOT_WHOLE" })).toBe(false)
  })
})
