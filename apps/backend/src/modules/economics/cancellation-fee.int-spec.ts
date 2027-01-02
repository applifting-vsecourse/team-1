import { randomUUID } from "node:crypto"
import { PrismaService } from "@/core/prisma/prisma.service"
import {
  api,
  connectTestPrisma,
  resetAndSeed,
  signIn,
  waitForBlockedQuery,
} from "@/test/integration/test-api"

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
  const balances = async () => {
    const { terms } = (await (
      await send("GET", `/organizer/applications/${applicationId}/payments`, olga)
    ).json()) as { terms: { refundableCzk: number; retainedCzk: number }[] }
    return {
      expectedOverpaymentCzk: terms[0].refundableCzk,
      expectedRetainedCzk: terms[0].retainedCzk,
    }
  }
  const refund = async (
    amountCzk: number,
    fromRetained: boolean,
    confirmed?: Awaited<ReturnType<typeof balances>>,
    requestId: string = randomUUID(),
  ) =>
    send("POST", `/organizer/applications/${applicationId}/payments/refunds`, olga, {
      requestId,
      amountCzk,
      termId,
      fromRetained,
      ...(fromRetained ? (confirmed ?? (await balances())) : {}),
    })
  const overview = async (): Promise<Overview> =>
    (await (await send("GET", `/organizer/events/${eventId}/cost-items`, olga)).json()) as Overview
  const overpayments = async () =>
    (await (
      await send("GET", `/organizer/events/${eventId}/payments/overpayments`, olga)
    ).json()) as { applicationId: string; amountCzk: number }[]
  const history = async (): Promise<HistoryEntry[]> =>
    (
      (await (
        await send("GET", `/organizer/applications/${applicationId}/history`, olga)
      ).json()) as { items: HistoryEntry[] }
    ).items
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

  /** The example of D-392: paid 3 000, kept 2 000, overpaid 1 000. */
  const paidThreeKeptTwo = async () => {
    const applicationTerm = await prisma.applicationTerm.findFirstOrThrow({
      where: { applicationId },
    })
    await prisma.payment.create({
      data: {
        organizationId: applicationTerm.organizationId,
        applicationTermId: applicationTerm.id,
        receiptId: randomUUID(),
        amountCzk: 1000,
        recordedById: organizerId,
      },
    })
    expect((await write(2000)).status).toBe(204)
  }
  const preview = (amountCzk: number) =>
    send(
      "GET",
      `/organizer/applications/${applicationId}/payments/refund-preview?amountCzk=${amountCzk}&termId=${termId}`,
      olga,
    )

  it("takes one refund from the overpayment first and the rest from the kept amount", async () => {
    await paidThreeKeptTwo()
    expect(await (await preview(1500)).json()).toEqual({
      overpaymentCzk: 1000,
      retainedCzk: 2000,
      fromRetainedCzk: 500,
      overpaymentAfterCzk: 0,
      retainedAfterCzk: 1500,
    })
    expect((await kept())[0].amount).toBe(2000)

    expect((await refund(1500, true)).status).toBe(204)
    expect(mine(await overpayments())).toEqual([])
    expect((await kept())[0].amount).toBe(1500)
    const trace = (await history()).filter((entry) => entry.kind === "CANCELLATION_FEE")
    expect(trace.map((entry) => [entry.change, entry.amountCzk, entry.balanceCzk])).toContainEqual([
      "REFUNDED",
      500,
      1500,
    ])
  })

  it("refuses a koruna more than the overpayment and the kept amount together", async () => {
    await paidThreeKeptTwo()
    for (const response of [await preview(3001), await refund(3001, true)]) {
      expect(response.status).toBe(409)
      expect(await response.json()).toMatchObject({
        code: "CANCELLATION_FEE_REFUND_EXCEEDS_AVAILABLE",
        params: { maximum: "3000", overpaymentCzk: "1000", retainedCzk: "2000" },
      })
    }
    expect((await refund(3000, true)).status).toBe(204)
    expect(await kept()).toEqual([])
  })

  it("never returns more than was available when two refunds race", async () => {
    await paidThreeKeptTwo()
    const confirmed = await balances()
    const results = await Promise.all([
      refund(2000, true, confirmed),
      refund(2000, true, confirmed),
    ])
    expect(results.map((response) => response.status).sort()).toEqual([204, 409])
    expect((await kept())[0].amount).toBe(1000)
  })

  it("refuses a split the organizer has not seen, but repeats a recorded refund", async () => {
    await paidThreeKeptTwo()
    // Two dialogs saw the same balances; 1 000 came wholly from the overpayment in both.
    const confirmed = await balances()
    const requestId = randomUUID()
    expect((await refund(1000, true, confirmed, requestId)).status).toBe(204)

    const stale = await refund(1000, true, confirmed)
    expect(stale.status).toBe(409)
    expect(await code(stale)).toBe("REFUND_SPLIT_CHANGED")
    expect((await refund(1000, true, confirmed, requestId)).status).toBe(204)
    expect((await kept())[0].amount).toBe(2000)
  })

  // The other side holds the locks of a term change (event, then application) while the write
  // runs. Taking the application first, the write deadlocks on the foreign key to the event.
  const againstTermChange = async (waitingIn: string, write: () => Promise<Response>) => {
    let pending: Promise<Response> | undefined
    await prisma.$transaction(
      async (tx) => {
        const [{ pid }] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`
        await tx.$queryRaw`SELECT id FROM event WHERE id = ${eventId} FOR UPDATE`
        pending = write()
        await waitForBlockedQuery(prisma, pid, waitingIn)
        await tx.$queryRaw`SELECT id FROM application WHERE id = ${applicationId} FOR UPDATE`
      },
      { timeout: 15000 },
    )
    return pending!
  }

  it("does not deadlock a payment that sends an e-mail with a term change", async () => {
    await prisma.applicationTerm.updateMany({
      where: { applicationId },
      data: { status: "CONFIRMED", priceCzk: 2500 },
    })
    const response = await againstTermChange("", () =>
      send("POST", `/organizer/applications/${applicationId}/payments`, olga, {
        requestId: randomUUID(),
        amountCzk: 500,
        termId,
      }),
    )
    expect(response.status).toBe(204)
  })

  it("does not deadlock a refund of the kept amount with a term change", async () => {
    await paidThreeKeptTwo()
    const confirmed = await balances()
    const response = await againstTermChange("", () => refund(1500, true, confirmed))
    expect(response.status).toBe(204)
  })

  it("drops the kept amount when the organizer restores the term", async () => {
    await write(1500)
    // An earlier test left a confirmed application of the same person in the term.
    await prisma.application.update({
      where: { id: applicationId },
      data: { lastName: "Obnova" },
    })
    const response = await send("PUT", `/organizer/applications/${applicationId}/terms`, olga, {
      termIds: [termId],
      confirmOverCapacity: true,
    })
    expect(response.status).toBe(200)
    expect(await kept()).toEqual([])
    const payments = (await (
      await send("GET", `/organizer/applications/${applicationId}/payments`, olga)
    ).json()) as { terms: { paidCzk: number; retainedCzk: number; owedCzk: number }[] }
    expect(payments.terms[0]).toMatchObject({ paidCzk: 2000, retainedCzk: 0, owedCzk: 2900 })
    const trace = (await history()).filter((entry) => entry.kind === "CANCELLATION_FEE")
    expect(trace.map((entry) => [entry.change, entry.amountCzk, entry.balanceCzk])).toContainEqual([
      "DELETED",
      1500,
      0,
    ])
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

  it("answers 403 for a term of another organization in the preview too", async () => {
    await paidThreeKeptTwo()
    const foreign = await prisma.term.findFirstOrThrow({
      where: {
        organizationId: {
          not: (await prisma.application.findUniqueOrThrow({ where: { id: applicationId } }))
            .organizationId,
        },
      },
    })
    termId = foreign.id
    expect((await preview(100)).status).toBe(403)
  })

  it("answers 403 for an organizer of another organization", async () => {
    expect((await write(100, ondrej)).status).toBe(403)
    expect((await send("DELETE", fee(), ondrej)).status).toBe(403)
    expect(await kept()).toEqual([])
  })
})
