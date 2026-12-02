import { PrismaService } from "@/core/prisma/prisma.service"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { isoDate } from "@/shared/utils/iso-date"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

type Amounts = { plan: number; paid: number; forecast: number }
type Overview = {
  categories: {
    forecast: number
    items: (Amounts & {
      id: string
      expenses: { id: string; amount: number; date: string; description: string | null }[]
    })[]
  }[]
  total: Amounts
}

describe("expenses of cost items (integration)", () => {
  let prisma: PrismaService
  let olga: string
  let ondrej: string
  let eventId: string
  let foreignEventId: string
  let categoryId: string
  let venue: string
  let bus: string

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

  const items = (event = eventId) => `/organizer/events/${event}/cost-items`
  const expenses = (item = venue, event = eventId) => `${items(event)}/${item}/expenses`

  const addItem = async (name: string, amount: number): Promise<string> => {
    const response = await send("POST", items(), olga, {
      name,
      categoryId,
      calculation: "FIXED",
      amount,
    })
    expect(response.status).toBe(201)
    return ((await response.json()) as { id: string }).id
  }

  const record = async (body: object, item = venue) => {
    const response = await send("POST", expenses(item), olga, body)
    expect(response.status).toBe(201)
    return (await response.json()) as { id: string; forecastChange: number }
  }

  const overview = async (): Promise<Overview> =>
    (await (await send("GET", items(), olga)).json()) as Overview

  const listed = async (id = venue) =>
    (await overview()).categories.flatMap((group) => group.items).find((item) => item.id === id)!

  const code = async (response: Response) => ((await response.json()) as { code: string }).code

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
    foreignEventId = (await eventOf("organizator2@example.com")).id
    categoryId = (
      await prisma.costCategory.findFirstOrThrow({
        where: { organizationId: own.organizationId },
      })
    ).id
  })

  beforeEach(async () => {
    await prisma.expense.deleteMany()
    await prisma.costItem.deleteMany()
    venue = await addItem("Pronájem areálu", 180_000)
    bus = await addItem("Autobus", 5_000)
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("records expenses and recounts the item, the category and the totals", async () => {
    const first = await record({ amount: 96_000 })
    expect(first.forecastChange).toBe(0)
    const second = await record({ amount: 90_000, date: "2026-11-20", description: " Záloha " })
    expect(second.forecastChange).toBe(6_000)
    await record({ amount: 4_590 }, bus)

    const item = await listed()
    expect(item).toMatchObject({ plan: 180_000, paid: 186_000, forecast: 186_000 })
    // Oldest day first; the one without a date got today's in Prague.
    expect(item.expenses).toEqual([
      { id: second.id, amount: 90_000, date: "2026-11-20", description: "Záloha" },
      {
        id: first.id,
        amount: 96_000,
        date: isoDate(todayInPrague(new Date())),
        description: null,
      },
    ])
    expect(await listed(bus)).toMatchObject({ paid: 4_590, forecast: 5_000 })
    const { total, categories } = await overview()
    expect(total).toEqual({ plan: 185_000, paid: 190_590, forecast: 191_000 })
    expect(categories[0].forecast).toBe(191_000)
  })

  it.each([
    [{ amount: 0 }, "COST_EXPENSE_AMOUNT_INVALID"],
    [{ amount: -1 }, "COST_EXPENSE_AMOUNT_INVALID"],
    [{ amount: 1.5 }, "COST_EXPENSE_AMOUNT_INVALID"],
    [{}, "COST_EXPENSE_AMOUNT_INVALID"],
    [{ amount: 1, date: "2026-02-30" }, "COST_EXPENSE_DATE_INVALID"],
    [{ amount: 1, date: "" }, "COST_EXPENSE_DATE_INVALID"],
    [{ amount: 1, organizationId: "x" }, "VALIDATION_FAILED"],
  ])("refuses %j and records nothing", async (body, error) => {
    const response = await send("POST", expenses(), olga, body)

    expect(response.status).toBe(400)
    expect(await code(response)).toBe(error)
    expect(await prisma.expense.count()).toBe(0)
  })

  it("records exactly 100 000 000 and refuses a crown more, when recording and changing", async () => {
    const { id } = await record({ amount: 100_000_000 })
    const path = `${expenses()}/${id}`
    const date = "2026-11-20"

    for (const response of [
      await send("POST", expenses(), olga, { amount: 100_000_001 }),
      await send("PUT", path, olga, { amount: 100_000_001, date }),
    ]) {
      expect(response.status).toBe(400)
      expect(await code(response)).toBe("COST_EXPENSE_AMOUNT_TOO_HIGH")
    }
    expect((await send("PUT", path, olga, { amount: 100_000_000, date })).status).toBe(200)
    expect(await listed()).toMatchObject({ paid: 100_000_000, forecast: 100_000_000 })
  })

  it("counts the change of a price × participants item from the participations", async () => {
    const participants = await prisma.applicationTerm.count({
      where: {
        status: { in: ["CONFIRMED", "ARCHIVED"] },
        application: { eventId },
      },
    })
    const response = await send("POST", items(), olga, {
      name: "Strava",
      categoryId,
      calculation: "PER_PARTICIPANT",
      amount: 100,
    })
    const food = ((await response.json()) as { id: string }).id
    const plan = 100 * participants

    expect((await listed(food)).plan).toBe(plan)
    // 50 CZK above the plan: the costs of the event grow by exactly that.
    const first = await record({ amount: plan + 50 }, food)
    expect(first.forecastChange).toBe(50)
    expect((await record({ amount: 70 }, food)).forecastChange).toBe(70)
  })

  it("changes an expense under the same rules and recounts the totals", async () => {
    const { id } = await record({ amount: 186_000, date: "2026-11-20", description: "Záloha" })
    const path = `${expenses()}/${id}`

    for (const body of [{ amount: 0, date: "2026-11-20" }, { amount: 1 }])
      expect((await send("PUT", path, olga, body)).status).toBe(400)
    const response = await send("PUT", path, olga, { amount: 90_000, date: "2026-11-28" })
    expect(response.status).toBe(200)

    const item = await listed()
    expect(item).toMatchObject({ paid: 90_000, forecast: 180_000 })
    expect(item.expenses).toEqual([{ id, amount: 90_000, date: "2026-11-28", description: null }])
    expect((await overview()).total).toEqual({ plan: 185_000, paid: 90_000, forecast: 185_000 })
  })

  it("deletes an expense and recounts the totals", async () => {
    const { id } = await record({ amount: 186_000 })

    expect((await send("DELETE", `${expenses()}/${id}`, olga)).status).toBe(204)

    expect(await listed()).toMatchObject({ paid: 0, forecast: 180_000, expenses: [] })
    expect((await send("DELETE", `${expenses()}/${id}`, olga)).status).toBe(403)
  })

  it("keeps an item with expenses; without them it can be deleted", async () => {
    const { id } = await record({ amount: 1 })

    const refused = await send("DELETE", `${items()}/${venue}`, olga)
    expect(refused.status).toBe(409)
    expect(await code(refused)).toBe("COST_ITEM_HAS_EXPENSES")
    expect(await prisma.costItem.count()).toBe(2)
    expect(await prisma.expense.count()).toBe(1)

    await send("DELETE", `${expenses()}/${id}`, olga)
    expect((await send("DELETE", `${items()}/${venue}`, olga)).status).toBe(204)
  })

  it("answers 403 for an expense of another item or event and changes nothing", async () => {
    const { id } = await record({ amount: 100 })
    const body = { amount: 1, date: "2026-11-20" }

    for (const path of [
      `${expenses(bus)}/${id}`,
      `${expenses(venue, foreignEventId)}/${id}`,
      `${expenses()}/unknown`,
    ]) {
      expect((await send("PUT", path, olga, body)).status).toBe(403)
      expect((await send("DELETE", path, olga)).status).toBe(403)
    }
    expect((await send("POST", expenses("unknown"), olga, body)).status).toBe(403)
    // An item of this event under the address of a foreign one.
    expect((await send("POST", expenses(venue, foreignEventId), olga, body)).status).toBe(403)
    expect(await listed()).toMatchObject({ paid: 100 })
  })

  it("answers 403 to another organization and 401 without a session", async () => {
    const { id } = await record({ amount: 100 })
    const body = { amount: 1, date: "2026-11-20" }

    for (const [method, path] of [
      ["POST", expenses()],
      ["PUT", `${expenses()}/${id}`],
      ["DELETE", `${expenses()}/${id}`],
    ]) {
      const sent = method === "DELETE" ? undefined : body
      expect((await send(method, path, ondrej, sent)).status).toBe(403)
      expect((await send(method, path, undefined, sent)).status).toBe(401)
    }
    expect(await listed()).toMatchObject({ paid: 100 })
  })

  it("only exposes the cost overview with expenses to the event's organization", async () => {
    const { id } = await record({ amount: 100 })
    const participant = await signIn("ucastnik@example.com", "password4")

    expect(await listed()).toMatchObject({ expenses: [{ id, amount: 100 }] })
    expect((await send("GET", items(), ondrej)).status).toBe(403)
    expect((await send("GET", items(), participant)).status).toBe(403)
    expect((await send("GET", items())).status).toBe(401)
  })

  it("deletes the expenses together with their event", async () => {
    await record({ amount: 1 })
    const { organizationId } = await prisma.event.findUniqueOrThrow({ where: { id: eventId } })
    const copy = await prisma.event.create({
      data: { name: "Temporary", organizationId, publicToken: "expense-cascade" },
    })
    const item = await prisma.costItem.create({
      data: { name: "X", amount: 1, categoryId, eventId: copy.id, organizationId },
    })
    await prisma.expense.create({
      data: {
        amount: 1,
        date: new Date(),
        costItemId: item.id,
        eventId: copy.id,
        organizationId,
      },
    })

    await prisma.event.delete({ where: { id: copy.id } })

    expect(await prisma.expense.count()).toBe(1)
  })
})
