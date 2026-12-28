import { czechIban, paymentSpayd, spaydMessage } from "@/shared/payment-qr/payment-qr"

describe("payment QR", () => {
  it("turns a Czech account number into an IBAN", () => {
    expect(czechIban("19-2000145399/0800")).toBe("CZ6508000000192000145399")
    expect(czechIban("CZ6508000000192000145399")).toBe("CZ6508000000192000145399")
    expect(czechIban("nonsense")).toBeNull()
  })

  it("builds a SPAYD of the total with the variable symbol", () => {
    expect(
      paymentSpayd({
        bankAccount: "19-2000145399/0800",
        amountCzk: 3049,
        variableSymbol: "2026000001",
        message: "Letní tábor *2027*",
      }),
    ).toBe(
      "SPD*1.0*ACC:CZ6508000000192000145399*AM:3049.00*CC:CZK*X-VS:2026000001*MSG:Letni tabor 2027",
    )
  })

  it("builds nothing when there is nothing to pay or the symbol is unusable", () => {
    const input = { bankAccount: "19-2000145399/0800", amountCzk: 100, variableSymbol: "1" }
    expect(paymentSpayd({ ...input, amountCzk: 0 })).toBeNull()
    expect(paymentSpayd({ ...input, variableSymbol: "ABC" })).toBeNull()
    expect(spaydMessage("A".repeat(80))).toHaveLength(60)
  })
})
