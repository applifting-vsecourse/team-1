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
          { status: "ARCHIVED", priceCzk: 400, payments: [{ amountCzk: 200 }] },
          { status: "CANCELLED", priceCzk: 500, payments: [{ amountCzk: 100 }] },
        ],
        { plan: 800, paid: 600, forecast: 900 },
        [{ id: "expense", costItemId: null, amount: 20, date: new Date(), description: null }],
      ),
    ).toEqual({
      collected: 700,
      costs: 920,
      paid: 620,
      remaining: 300,
      balance: -220,
      overpayments: 300,
    })
  })
})
