import { PrismaService } from "@/core/prisma/prisma.service"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

type Income = { id: string; name: string; amount: number; date: string; kind: string }
type Overview = {
  incomes: Income[]
  result: {
    collected: number
    expectedIncome: number
    otherIncome: number
    balance: number
    expectedBalance: number
  }
}

describe("income items (integration)", () => {
  let prisma: PrismaService
  let olga: string
  let ondrej: string
  let eventId: string
  let organizationId: string
  let foreignEventId: string

  const send = (method: string, path: string, cookie?: string, body?: unknown) =>
    fetch(api(path), {
      method,
      headers: {
        "Accept-Language": "cs",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })

  const incomes = (event = eventId) => `/organizer/events/${event}/incomes`
  const grant = { name: "Dotace obce", amount: 20_000, date: "2026-11-15" }
  const code = async (response: Response) => ((await response.json()) as { code: string }).code

  const overview = async (): Promise<Overview> =>
    (await (await send("GET", `/organizer/events/${eventId}/cost-items`, olga)).json()) as Overview

  const record = async (body: object = grant) => {
    const response = await send("POST", incomes(), olga, body)
    expect(response.status).toBe(201)
    return ((await response.json()) as { id: string }).id
  }

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    olga = await signIn("organizator@example.com", "password1")
    ondrej = await signIn("organizator2@example.com", "password2")
    const eventOf = (email: string) =>
      prisma.event.findFirstOrThrow({
        where: { organization: { members: { some: { user: { email } } } } },
        orderBy: { createdAt: "asc" },
      })
    const own = await eventOf("organizator@example.com")
    eventId = own.id
    organizationId = own.organizationId
    foreignEventId = (await eventOf("organizator2@example.com")).id
  })

  beforeEach(async () => {
    await prisma.incomeItem.deleteMany()
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("adds an income to the result without touching what the participants paid", async () => {
    const before = await overview()
    const paymentsBefore = await prisma.payment.count()

    const id = await record()

    const after = await overview()
    expect(after.incomes).toEqual([{ id, ...grant, kind: "OTHER", application: null }])
    expect(after.result.otherIncome).toBe(20_000)
    expect(after.result.collected).toBe(before.result.collected)
    expect(after.result.balance).toBe(before.result.balance + 20_000)
    expect(after.result.expectedIncome).toBe(before.result.expectedIncome)
    expect(after.result.expectedBalance).toBe(before.result.expectedBalance + 20_000)
    expect(await prisma.payment.count()).toBe(paymentsBefore)
  })

  it("lists the incomes oldest day first and trims the name", async () => {
    await record({ ...grant, name: " Pozdní ", date: "2026-12-01" })
    await record({ ...grant, name: "První", date: "2026-10-01" })

    expect((await overview()).incomes.map(({ name }) => name)).toEqual(["První", "Pozdní"])
  })

  it("takes the highest amount and a day in the future", async () => {
    await record({ ...grant, amount: 100_000_000, date: "2099-01-01" })
    expect((await overview()).result.otherIncome).toBe(100_000_000)
  })

  it.each([
    ["no name", { name: undefined }, "INCOME_ITEM_NAME_REQUIRED"],
    ["a blank name", { name: "   " }, "INCOME_ITEM_NAME_REQUIRED"],
    ["no amount", { amount: undefined }, "INCOME_ITEM_AMOUNT_INVALID"],
    ["zero", { amount: 0 }, "INCOME_ITEM_AMOUNT_INVALID"],
    ["a negative amount", { amount: -100 }, "INCOME_ITEM_AMOUNT_INVALID"],
    ["a fraction", { amount: 10.5 }, "INCOME_ITEM_AMOUNT_INVALID"],
    ["too much", { amount: 100_000_001 }, "INCOME_ITEM_AMOUNT_TOO_HIGH"],
    ["no date", { date: undefined }, "INCOME_ITEM_DATE_INVALID"],
    ["an impossible date", { date: "2026-02-31" }, "INCOME_ITEM_DATE_INVALID"],
  ])("refuses %s and stores nothing", async (_name, change, error) => {
    const created = await send("POST", incomes(), olga, { ...grant, ...change })
    expect(created.status).toBe(400)
    expect(await code(created)).toBe(error)

    const id = await record()
    const changed = await send("PUT", `${incomes()}/${id}`, olga, { ...grant, ...change })
    expect(changed.status).toBe(400)
    expect(await code(changed)).toBe(error)

    expect((await overview()).incomes).toEqual([{ id, ...grant, kind: "OTHER", application: null }])
  })

  it("changes and deletes an income", async () => {
    const id = await record()

    const changed = await send("PUT", `${incomes()}/${id}`, olga, {
      name: "Sponzor",
      amount: 15_000,
      date: "2026-11-16",
    })
    expect(changed.status).toBe(200)
    expect((await overview()).incomes).toEqual([
      { id, name: "Sponzor", amount: 15_000, date: "2026-11-16", kind: "OTHER", application: null },
    ])
    expect((await overview()).result.otherIncome).toBe(15_000)

    expect((await send("DELETE", `${incomes()}/${id}`, olga)).status).toBe(204)
    expect((await overview()).incomes).toEqual([])
    expect((await overview()).result.otherIncome).toBe(0)
  })

  it("leaves a cancellation fee to its application", async () => {
    const { id } = await prisma.incomeItem.create({
      data: {
        ...grant,
        date: new Date("2026-11-15"),
        eventId,
        organizationId,
        kind: "CANCELLATION_FEE",
      },
      select: { id: true },
    })

    const changed = await send("PUT", `${incomes()}/${id}`, olga, { ...grant, amount: 1 })
    expect(changed.status).toBe(409)
    expect(await code(changed)).toBe("INCOME_ITEM_CANCELLATION_FEE")
    const deleted = await send("DELETE", `${incomes()}/${id}`, olga)
    expect(deleted.status).toBe(409)
    expect(await code(deleted)).toBe("INCOME_ITEM_CANCELLATION_FEE")

    const { incomes: listed, result } = await overview()
    expect(listed).toEqual([{ id, ...grant, kind: "CANCELLATION_FEE", application: null }])
    expect(result.otherIncome).toBe(20_000)
  })

  it("answers 403 with no content for a foreign or unknown event and income", async () => {
    const id = await record()
    const foreign = await prisma.incomeItem.create({
      data: {
        ...grant,
        date: new Date(grant.date),
        eventId: foreignEventId,
        organizationId: (await prisma.event.findUniqueOrThrow({ where: { id: foreignEventId } }))
          .organizationId,
      },
      select: { id: true },
    })

    const forbidden = [
      // Another organization's event.
      await send("POST", incomes(), ondrej, grant),
      await send("PUT", `${incomes()}/${id}`, ondrej, grant),
      await send("DELETE", `${incomes()}/${id}`, ondrej),
      // An income of another event through the own event.
      await send("PUT", `${incomes()}/${foreign.id}`, olga, grant),
      await send("DELETE", `${incomes()}/${foreign.id}`, olga),
      // Unknown event and unknown income.
      await send("POST", incomes("missing"), olga, grant),
      await send("PUT", `${incomes()}/missing`, olga, grant),
      // A foreign income is refused before its body is judged.
      await send("PUT", `${incomes()}/${foreign.id}`, olga, { ...grant, amount: 0 }),
      await send("DELETE", `${incomes()}/missing`, olga),
      // A body of the wrong shape is no reason to answer 400 where the record is not theirs.
      await send("POST", incomes(), ondrej, { ...grant, extra: true }),
      await send("PUT", `${incomes()}/${id}`, ondrej, { ...grant, name: 5 }),
      await send("PUT", `${incomes()}/${foreign.id}`, olga, { ...grant, extra: true }),
      await send("PUT", `${incomes()}/missing`, olga, { ...grant, date: 5 }),
    ]
    for (const response of forbidden) expect(response.status).toBe(403)

    expect((await overview()).incomes).toHaveLength(1)
    expect(await prisma.incomeItem.count({ where: { eventId: foreignEventId } })).toBe(1)
  })

  it("needs a signed-in organizer", async () => {
    expect((await send("POST", incomes(), undefined, grant)).status).toBe(401)
  })
})
