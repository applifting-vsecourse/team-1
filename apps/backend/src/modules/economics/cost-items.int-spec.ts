import { PrismaService } from "@/core/prisma/prisma.service"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

type Overview = {
  itemCount: number
  categories: {
    name: string
    forecast: number
    items: { id: string; name: string; calculation: string; plan: number; forecast: number }[]
  }[]
  total: { plan: number; forecast: number }
}

describe("planned cost items (integration)", () => {
  let prisma: PrismaService
  let olga: string
  let ondrej: string
  let eventId: string
  /** Category ids of Olga's organization, by default key. */
  let category: Record<string, string>
  let foreignCategory: string

  const request = (path: string, cookie?: string, body?: unknown): Promise<Response> =>
    fetch(api(path), {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "Accept-Language": "cs",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })

  const items = (id = eventId): string => `/organizer/events/${id}/cost-items`

  const change = (method: "PUT" | "DELETE", path: string, cookie?: string, body?: unknown) =>
    fetch(api(path), {
      method,
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })

  const add = async (name: string, categoryId: string, amount: number): Promise<string> => {
    const response = await request(items(), olga, { name, categoryId, amount })
    expect(response.status).toBe(201)
    return ((await response.json()) as { id: string }).id
  }

  const overview = async (id = eventId): Promise<Overview> => {
    const response = await request(items(id), olga)
    expect(response.status).toBe(200)
    return (await response.json()) as Overview
  }

  const eventsOf = (email: string): Promise<{ id: string; organizationId: string }[]> =>
    prisma.event.findMany({
      where: { organization: { members: { some: { user: { email } } } } },
      select: { id: true, organizationId: true },
      orderBy: { createdAt: "asc" },
    })

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    olga = await signIn("organizator@example.com", "password1")
    ondrej = await signIn("organizator2@example.com", "password2")
    const [own] = await eventsOf("organizator@example.com")
    const [foreign] = await eventsOf("organizator2@example.com")
    eventId = own.id
    const categories = await prisma.costCategory.findMany({
      where: { organizationId: own.organizationId },
    })
    category = Object.fromEntries(categories.map((row) => [row.defaultKey, row.id]))
    foreignCategory = (
      await prisma.costCategory.findFirstOrThrow({
        where: { organizationId: foreign.organizationId },
      })
    ).id
  })

  beforeEach(async () => {
    await prisma.costItem.deleteMany()
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("lists items by category in the order of categories, with totals", async () => {
    for (const body of [
      { name: "Autobus", categoryId: category.TRANSPORT, amount: 12_000 },
      { name: "  Pronájem areálu  ", categoryId: category.VENUE, amount: 45_000 },
      { name: "Vlak", categoryId: category.TRANSPORT, amount: 0 },
    ]) {
      const response = await request(items(), olga, body)
      expect(response.status).toBe(201)
      expect(await response.json()).toEqual({ id: expect.any(String) })
    }

    const result = await overview()

    expect(result.itemCount).toBe(3)
    expect(result.categories.map((group) => [group.name, group.forecast])).toEqual([
      ["Prostory", 45_000],
      ["Doprava", 12_000],
    ])
    expect(result.categories[0].items).toEqual([
      {
        id: expect.any(String),
        name: "Pronájem areálu",
        calculation: "FIXED",
        amount: 45_000,
        plan: 45_000,
        forecast: 45_000,
      },
    ])
    expect(result.categories[1].items.map((item) => item.name)).toEqual(["Autobus", "Vlak"])
    expect(result.total).toEqual({ plan: 57_000, forecast: 57_000 })
  })

  it("keeps items to their event", async () => {
    await request(items(), olga, { name: "Autobus", categoryId: category.TRANSPORT, amount: 1 })
    const [, second] = await eventsOf("organizator@example.com")

    expect(await overview(second.id)).toEqual({
      itemCount: 0,
      categories: [],
      total: { plan: 0, forecast: 0 },
    })
  })

  it.each([
    [{ name: "   " }, "COST_ITEM_NAME_REQUIRED"],
    [{ name: undefined }, "COST_ITEM_NAME_REQUIRED"],
    [{ categoryId: undefined }, "COST_ITEM_CATEGORY_REQUIRED"],
    [{ amount: -1 }, "COST_ITEM_AMOUNT_INVALID"],
    [{ amount: 10.5 }, "COST_ITEM_AMOUNT_INVALID"],
    [{ amount: undefined }, "COST_ITEM_AMOUNT_INVALID"],
    [{ amount: 100_000_001 }, "COST_ITEM_AMOUNT_TOO_HIGH"],
    [{ amount: 3_000_000_000 }, "COST_ITEM_AMOUNT_TOO_HIGH"],
    [{ name: "a".repeat(201) }, "VALIDATION_FAILED"],
  ])("rejects %j", async (change, code) => {
    const response = await request(items(), olga, {
      name: "Autobus",
      categoryId: category.TRANSPORT,
      amount: 100,
      ...change,
    })

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ code })
    expect(await prisma.costItem.count()).toBe(0)
  })

  it("refuses a category of another organization or an unknown one", async () => {
    for (const categoryId of [foreignCategory, "unknown-category"]) {
      const response = await request(items(), olga, { name: "Autobus", categoryId, amount: 1 })
      expect(response.status).toBe(403)
    }
    expect(await prisma.costItem.count()).toBe(0)
  })

  it("is closed to other organizations, participants and visitors", async () => {
    const body = { name: "Autobus", categoryId: category.TRANSPORT, amount: 1 }
    const participant = await signIn("ucastnik@example.com", "password4")

    for (const [cookie, status] of [
      [ondrej, 403],
      [participant, 403],
      [undefined, 401],
    ] as const) {
      expect((await request(items(), cookie)).status).toBe(status)
      expect((await request(items(), cookie, body)).status).toBe(status)
    }
    expect((await request(items("unknown-event"), olga)).status).toBe(403)
    expect(await prisma.costItem.count()).toBe(0)
  })

  it("changes the name, category and amount and recounts the totals", async () => {
    await add("Pronájem areálu", category.VENUE, 45_000)
    const bus = await add("Autobus", category.TRANSPORT, 12_000)

    const response = await change("PUT", `${items()}/${bus}`, olga, {
      name: "  Vlak  ",
      categoryId: category.FOOD,
      amount: 15_000,
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ id: bus })
    const result = await overview()
    // The category left without an item disappears.
    expect(result.categories.map((group) => [group.name, group.forecast])).toEqual([
      ["Prostory", 45_000],
      ["Strava", 15_000],
    ])
    expect(result.categories[1].items[0]).toMatchObject({ id: bus, name: "Vlak", plan: 15_000 })
    expect(result.total).toEqual({ plan: 60_000, forecast: 60_000 })
  })

  it.each([
    [{ name: "   " }, "COST_ITEM_NAME_REQUIRED"],
    [{ categoryId: undefined }, "COST_ITEM_CATEGORY_REQUIRED"],
    [{ amount: -1 }, "COST_ITEM_AMOUNT_INVALID"],
    [{ amount: 10.5 }, "COST_ITEM_AMOUNT_INVALID"],
    [{ amount: undefined }, "COST_ITEM_AMOUNT_INVALID"],
    [{ amount: 100_000_001 }, "COST_ITEM_AMOUNT_TOO_HIGH"],
    [{ amount: 3_000_000_000 }, "COST_ITEM_AMOUNT_TOO_HIGH"],
    [{ name: "a".repeat(201) }, "VALIDATION_FAILED"],
  ])("rejects a change to %j", async (invalid, code) => {
    const bus = await add("Autobus", category.TRANSPORT, 100)

    const response = await change("PUT", `${items()}/${bus}`, olga, {
      name: "Vlak",
      categoryId: category.TRANSPORT,
      amount: 200,
      ...invalid,
    })

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ code })
    expect(await prisma.costItem.findUniqueOrThrow({ where: { id: bus } })).toMatchObject({
      name: "Autobus",
      amount: 100,
    })
  })

  it("refuses to move an item to a category of another organization", async () => {
    const bus = await add("Autobus", category.TRANSPORT, 100)

    for (const categoryId of [foreignCategory, "unknown-category"]) {
      const body = { name: "Autobus", categoryId, amount: 100 }
      expect((await change("PUT", `${items()}/${bus}`, olga, body)).status).toBe(403)
    }
    expect(await prisma.costItem.findUniqueOrThrow({ where: { id: bus } })).toMatchObject({
      categoryId: category.TRANSPORT,
    })
  })

  it("deletes an item and takes it out of the totals", async () => {
    await add("Pronájem areálu", category.VENUE, 45_000)
    const bus = await add("Autobus", category.TRANSPORT, 12_000)

    const response = await change("DELETE", `${items()}/${bus}`, olga)

    expect(response.status).toBe(204)
    const result = await overview()
    expect(result.itemCount).toBe(1)
    expect(result.categories.map((group) => group.name)).toEqual(["Prostory"])
    expect(result.total).toEqual({ plan: 45_000, forecast: 45_000 })
    expect((await change("DELETE", `${items()}/${bus}`, olga)).status).toBe(403)
  })

  it("answers 403 for an unknown item and for an item of another event", async () => {
    const bus = await add("Autobus", category.TRANSPORT, 100)
    const [, second] = await eventsOf("organizator@example.com")
    const body = { name: "Vlak", categoryId: category.TRANSPORT, amount: 1 }

    for (const path of [`${items()}/unknown-item`, `${items(second.id)}/${bus}`]) {
      for (const response of [
        await change("PUT", path, olga, body),
        await change("DELETE", path, olga),
      ]) {
        expect(response.status).toBe(403)
        expect(await response.json()).toEqual({
          statusCode: 403,
          code: "FORBIDDEN",
          message: "Forbidden",
        })
      }
    }
    expect(await prisma.costItem.findMany()).toMatchObject([{ id: bus, name: "Autobus" }])
  })

  it("lets nobody else change or delete an item", async () => {
    const bus = await add("Autobus", category.TRANSPORT, 100)
    const participant = await signIn("ucastnik@example.com", "password4")
    const body = { name: "Vlak", categoryId: category.TRANSPORT, amount: 1 }
    const [foreign] = await eventsOf("organizator2@example.com")

    for (const [cookie, status] of [
      [ondrej, 403],
      [participant, 403],
      [undefined, 401],
    ] as const) {
      expect((await change("PUT", `${items()}/${bus}`, cookie, body)).status).toBe(status)
      expect((await change("DELETE", `${items()}/${bus}`, cookie)).status).toBe(status)
    }
    // A foreign item under the organizer's own event is refused too.
    const own = { ...body, categoryId: foreignCategory }
    expect((await change("PUT", `${items(foreign.id)}/${bus}`, ondrej, own)).status).toBe(403)
    expect((await change("DELETE", `${items(foreign.id)}/${bus}`, ondrej)).status).toBe(403)
    expect(await prisma.costItem.findMany()).toMatchObject([{ id: bus, name: "Autobus" }])
  })

  it("deletes the items with their event", async () => {
    const [own] = await eventsOf("organizator@example.com")
    const empty = await prisma.event.create({
      data: { organizationId: own.organizationId, name: "Prázdná", publicToken: "cost-items" },
    })
    await request(items(empty.id), olga, {
      name: "Autobus",
      categoryId: category.TRANSPORT,
      amount: 1,
    })
    expect(await prisma.costItem.count()).toBe(1)

    await prisma.event.delete({ where: { id: empty.id } })

    expect(await prisma.costItem.count()).toBe(0)
  })
})
