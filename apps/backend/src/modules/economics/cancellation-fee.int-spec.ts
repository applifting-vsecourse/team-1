import { randomUUID } from "node:crypto"
import { PrismaService } from "@/core/prisma/prisma.service"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

type Overview = {
  incomes: {
    id: string
    name: string
    amount: number
    kind: string
    application: { id: string } | null
  }[]
  result: { otherIncome: number; overpayments: number; balance: number }
}
type HistoryEntry = { kind: string; change?: string; amountCzk?: number; balanceCzk?: number }

describe("kept amount of a cancelled term (integration)", () => {
  let prisma: PrismaService
  let olga: string
  let ondrej: string
  let applicationId: string
  let termId: string
  let eventId: string
  let organizerId: string
  let receiptId: string

  const send = (method: string, path: string, cookie: string, body?: unknown) =>
    fetch(api(path), {
      method,
      headers: {
        "Accept-Language": "cs",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        Cookie: cookie,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })

  const fee = () => `/organizer/applications/${applicationId}/terms/${termId}/cancellation-fee`
  const write = (amountCzk: number, cookie = olga, date = "2026-12-20") =>
    send("PUT", fee(), cookie, { amountCzk, date })
  const code = async (response: Response) => ((await response.json()) as { code: string }).code
  const refund = (amountCzk: number, fromRetained: boolean) =>
    send("POST", `/organizer/applications/${applicationId}/payments/refunds`, olga, {
      requestId: randomUUID(),
      amountCzk,
      termId,
      fromRetained,
    })
  const overview = async (): Promise<Overview> =>
    (await (await send("GET", `/organizer/events/${eventId}/cost-items`, olga)).json()) as Overview
  const overpayments = async () =>
    (await (
      await send("GET", `/organizer/events/${eventId}/payments/overpayments`, olga)
    ).json()) as { applicationId: string; amountCzk: number }[]
  const history = async (): Promise<HistoryEntry[]> =>
    (await (
      await send("GET", `/organizer/applications/${applicationId}/history`, olga)
    ).json()) as HistoryEntry[]
  const mine = <T extends { applicationId?: string }>(rows: T[]) =>
    rows.filter((row) => row.applicationId === applicationId)
  const kept = async () =>
    (await overview()).incomes.filter((income) => income.application?.id === applicationId)

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    olga = await signIn("organizator@example.com", "password1")
    ondrej = await signIn("organizator2@example.com", "password2")
    organizerId = (
      await prisma.user.findUniqueOrThrow({ where: { email: "organizator@example.com" } })
    ).id
  })
  afterAll(async () => {
    await prisma?.$disconnect()
  })

  beforeEach(async () => {
    receiptId = randomUUID()
    const event = await prisma.event.findUniqueOrThrow({
      where: { publicToken: "demo-letni-kemp-2027" },
      include: { terms: { orderBy: { startsOn: "asc" } } },
    })
    const term = event.terms[0]
    const application = await prisma.application.create({
      data: {
        organizationId: event.organizationId,
        eventId: event.id,
        accessToken: `fee-test-${randomUUID()}`,
        firstName: "Storno",
        lastName: "Test",
        birthDate: new Date("2000-01-01"),
        gender: "FEMALE",
        email: `fee-${randomUUID()}@example.com`,
        consentAt: new Date(),
        terms: {
          create: {
            organizationId: event.organizationId,
            termId: term.id,
            status: "CANCELLED",
            priceCzk: 4900,
            payments: {
              create: {
                organizationId: event.organizationId,
                receiptId,
                amountCzk: 2000,
                recordedById: organizerId,
              },
            },
          },
        },
      },
    })
    applicationId = application.id
    termId = term.id
    eventId = event.id
  })

  it("writes a kept amount up to the overpayment and shows it as an income", async () => {
    expect((await write(500)).status).toBe(204)
    expect(await kept()).toMatchObject([
      { name: "Storno poplatky", amount: 500, kind: "CANCELLATION_FEE" },
    ])
    expect((await overview()).result.otherIncome).toBeGreaterThanOrEqual(500)
    expect(mine(await overpayments())).toMatchObject([{ amountCzk: 1500 }])
  })

  it("refuses more than the overpayment", async () => {
    const response = await write(2001)
    expect(response.status).toBe(409)
    expect(await code(response)).toBe("CANCELLATION_FEE_EXCEEDS_OVERPAYMENT")
    expect(await kept()).toEqual([])
  })

  it("refuses a term that is not cancelled", async () => {
    await prisma.applicationTerm.updateMany({
      where: { applicationId },
      data: { status: "CONFIRMED" },
    })
    const response = await write(100)
    expect(response.status).toBe(400)
    expect(await code(response)).toBe("CANCELLATION_FEE_TERM_NOT_CANCELLED")
  })

  it("changes and deletes it, and the economics refuse both for the income", async () => {
    await write(500)
    expect((await write(2000)).status).toBe(204)
    const [income] = await kept()
    expect(income.amount).toBe(2000)
    expect(mine(await overpayments())).toEqual([])

    for (const method of ["PUT", "DELETE"]) {
      const response = await send(
        method,
        `/organizer/events/${eventId}/incomes/${income.id}`,
        olga,
        method === "PUT" ? { name: "x", amount: 1, date: "2026-12-01" } : undefined,
      )
      expect(response.status).toBe(409)
      expect(await code(response)).toBe("INCOME_ITEM_CANCELLATION_FEE")
    }

    expect((await send("DELETE", fee(), olga)).status).toBe(204)
    expect(await kept()).toEqual([])
    expect(mine(await overpayments())).toMatchObject([{ amountCzk: 2000 }])
    expect((await send("DELETE", fee(), olga)).status).toBe(404)
  })

  it("lowers the income by a refund of the kept amount and removes it at zero", async () => {
    await write(2000)
    const early = await refund(100, true)
    expect(early.status).toBe(204)
    expect((await kept())[0].amount).toBe(1900)
    // The overpayment is untouched: money paid fell by as much as the kept amount.
    expect(mine(await overpayments())).toEqual([])

    expect((await refund(1901, true)).status).toBe(409)
    expect((await refund(1900, true)).status).toBe(204)
    expect(await kept()).toEqual([])

    const trace = (await history()).filter((entry) => entry.kind === "CANCELLATION_FEE")
    expect(trace.map((entry) => [entry.change, entry.amountCzk, entry.balanceCzk])).toEqual(
      expect.arrayContaining([
        ["WRITTEN", 2000, 2000],
        ["REFUNDED", 100, 1900],
        ["REFUNDED", 1900, 0],
      ]),
    )
  })

  it("returns the overpayment first when there is one", async () => {
    await write(500)
    const response = await refund(100, true)
    expect(response.status).toBe(409)
    expect(await code(response)).toBe("CANCELLATION_FEE_OVERPAYMENT_FIRST")
    expect((await refund(1500, false)).status).toBe(204)
    expect(mine(await overpayments())).toEqual([])
  })

  it("does not let a refund exceed the overpayment left after the kept amount", async () => {
    await write(500)
    const response = await refund(1501, false)
    expect(response.status).toBe(409)
    expect(await code(response)).toBe("REFUND_EXCEEDS_OVERPAYMENT")
  })

  it("keeps the cap when a payment and a kept amount race", async () => {
    const results = await Promise.all([write(2000), write(2000), write(1500)])
    expect(results.every((response) => [204, 409].includes(response.status))).toBe(true)
    const income = await kept()
    expect(income).toHaveLength(1)
    expect(income[0].amount).toBeLessThanOrEqual(2000)
  })

  it("takes the kept amount off the overpayment of the summary and of the application list", async () => {
    const owed = async () =>
      (
        (await (
          await send("GET", `/organizer/applications/${applicationId}/payments`, olga)
        ).json()) as { amountOwedCzk: number }
      ).amountOwedCzk
    const listed = async (payment: string) =>
      (
        (await (
          await send("GET", `/organizer/events/${eventId}/applications?payment=${payment}`, olga)
        ).json()) as { id: string }[]
      ).some((row) => row.id === applicationId)

    expect(await owed()).toBe(-2000)
    expect(await listed("OVERPAID")).toBe(true)
    await write(1500)
    expect(await owed()).toBe(-500)
    expect(await listed("OVERPAID")).toBe(true)
    await write(2000)
    expect(await owed()).toBe(0)
    expect(await listed("OVERPAID")).toBe(false)
  })

  it("refuses to cancel a payment that the kept amount is taken from", async () => {
    await write(2000)
    const response = await send(
      "DELETE",
      `/organizer/applications/${applicationId}/payments/${receiptId}`,
      olga,
    )
    expect(response.status).toBe(409)
    expect(await code(response)).toBe("CANCELLATION_FEE_PAYMENT_UNCOVERED")
    expect((await kept())[0].amount).toBe(2000)
  })

  it("refuses to lower a payment below the kept amount, but allows it down to it", async () => {
    await write(1500)
    const correct = (amountCzk: number) =>
      send("PATCH", `/organizer/applications/${applicationId}/payments/${receiptId}`, olga, {
        requestId: randomUUID(),
        amountCzk,
        termId,
      })
    const refused = await correct(1000)
    expect(refused.status).toBe(409)
    expect(await code(refused)).toBe("CANCELLATION_FEE_PAYMENT_UNCOVERED")
    expect((await correct(1500)).status).toBe(204)
    expect((await kept())[0].amount).toBe(1500)
  })

  it("answers 403 for an organizer of another organization", async () => {
    expect((await write(100, ondrej)).status).toBe(403)
    expect((await send("DELETE", fee(), ondrej)).status).toBe(403)
    expect(await kept()).toEqual([])
  })
})
