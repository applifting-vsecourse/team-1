import { eventResult } from "./event-result"

describe("eventResult", () => {
  it("counts every cap and refund separately without using another term's unpaid balance", () => {
    expect(
      eventResult(
        [
          {
            status: "CONFIRMED",
            priceCzk: 500,
            payments: [{ amountCzk: 800 }, { amountCzk: -100 }],
          },
          { status: "CONFIRMED", priceCzk: 300, payments: [{ amountCzk: 100 }] },
          { status: "ARCHIVED", priceCzk: 400, payments: [{ amountCzk: 200 }] },
          { status: "CANCELLED", priceCzk: 500, payments: [{ amountCzk: 100 }] },
        ],
        { plan: 800, paid: 620, forecast: 920 },
        [],
      ),
    ).toEqual({
      collected: 800,
      expectedIncome: 1_000,
      expectedBalance: 80,
      otherIncome: 0,
      costs: 920,
      paid: 620,
      remaining: 300,
      balance: -120,
      overpayments: 300,
    })
  })
  it("subtracts a valid refund on a counted term when its original receipt was cancelled", () => {
    const { collected, overpayments } = eventResult(
      [
        { status: "CONFIRMED", priceCzk: 500, payments: [{ amountCzk: -100 }] },
        { status: "CANCELLED", priceCzk: 500, payments: [{ amountCzk: -100 }] },
      ],
      { plan: 0, paid: 0, forecast: 0 },
      [],
    )
    expect(collected).toBe(-100)
    expect(overpayments).toBe(0)
  })

  it("adds other income to the result and leaves what was collected alone", () => {
    expect(
      eventResult(
        [{ status: "CONFIRMED", priceCzk: 500, payments: [{ amountCzk: 500 }] }],
        { plan: 0, paid: 0, forecast: 900 },
        [{ amount: 20_000 }, { amount: 100 }],
      ),
    ).toMatchObject({
      collected: 500,
      expectedIncome: 500,
      otherIncome: 20_100,
      costs: 900,
      balance: 19_700,
      expectedBalance: 19_700,
    })
  })
})
