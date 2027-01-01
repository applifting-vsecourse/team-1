import { randomUUID } from "node:crypto"
import { PrismaService } from "@/core/prisma/prisma.service"
import { ApplicationTermStatus } from "@/generated/prisma/client"
import type { Estimate } from "@/modules/economics/domain/estimate"
import { EventResult } from "@/modules/economics/domain/event-result"
import {
  api,
  connectTestPrisma,
  resetAndSeed,
  signIn,
  waitForBlockedQuery,
} from "@/test/integration/test-api"
import { defaultCostCategories } from "./domain/cost-category"

type Overview = {
  result: EventResult
  estimate: Estimate
  itemCount: number
  participantCount: number
  categorySummaries: { name: string; forecast: number; paid: number }[]
  categories: {
    name: string
    forecast: number
    items: {
      id: string
      name: string
      calculation: string
      amount: number
      quantity: number | null
      participantCount: number | null
      plan: number
      paid: number
      forecast: number
      expenses: unknown[]
    }[]
  }[]
  total: { plan: number; paid: number; forecast: number }
}

describe("planned cost items (integration)", () => {
  let prisma: PrismaService
  let olga: string
  let ondrej: string
  let eventId: string
  /** Category ids of the event, by default key. */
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

  const change = (
    method: "PUT" | "PATCH" | "DELETE",
    path: string,
    cookie?: string,
    body?: unknown,
  ) =>
    fetch(api(path), {
      method,
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })

  const add = async (name: string, categoryId: string, amount: number): Promise<string> => {
    const response = await request(items(), olga, {
      name,
      categoryId,
      calculation: "FIXED",
      amount,
    })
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
    const categories = await prisma.costCategory.findMany({ where: { eventId } })
    category = Object.fromEntries(categories.map((row) => [row.defaultKey, row.id]))
    foreignCategory = (
      await prisma.costCategory.findFirstOrThrow({
        where: { organizationId: foreign.organizationId },
      })
    ).id
  })

  beforeEach(async () => {
    await prisma.expense.deleteMany()
    await prisma.eventReserve.deleteMany()
    await prisma.costItem.deleteMany()
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("lists items by category in the order of categories, with totals", async () => {
    for (const body of [
      { name: "Autobus", categoryId: category.TRANSPORT, calculation: "FIXED", amount: 12_000 },
      {
        name: "  Pronájem areálu  ",
        categoryId: category.VENUE,
        calculation: "FIXED",
        amount: 45_000,
      },
      { name: "Vlak", categoryId: category.TRANSPORT, calculation: "FIXED", amount: 0 },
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
        quantity: null,
        participantCount: null,
        plan: 45_000,
        paid: 0,
        forecast: 45_000,
        closed: false,
        saved: 0,
        expenses: [],
      },
    ])
    expect(result.categories[1].items.map((item) => item.name)).toEqual(["Autobus", "Vlak"])
    expect(result.total).toEqual({ plan: 57_000, paid: 0, forecast: 57_000 })
  })

  it("reads the draw and its reserve from the same snapshot during a funding change", async () => {
    const [{ organizationId }] = await eventsOf("organizator@example.com")
    const reserve = await prisma.eventReserve.create({
      data: { eventId, organizationId, amount: 100 },
    })
    const draw = await prisma.expense.create({
      data: {
        eventId,
        organizationId,
        amount: 80,
        fromReserve: true,
        date: new Date("2026-11-25"),
      },
    })

    let reading!: Promise<Response>
    await prisma.$transaction(
      async (tx) => {
        // Pause the overview between reads while the draw returns to ordinary expenses.
        await tx.$executeRaw`LOCK TABLE expense IN ACCESS EXCLUSIVE MODE`
        const [{ pid }] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`
        reading = request(items(), olga)
        await waitForBlockedQuery(prisma, pid, '"expense"')
        await tx.expense.update({ where: { id: draw.id }, data: { fromReserve: false } })
        await tx.eventReserve.delete({ where: { id: reserve.id } })
      },
      { timeout: 10_000 },
    )

    const response = await reading
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      reserve: { paid: 80 },
      unassignedExpenses: { paid: 0 },
      total: { paid: 80, forecast: 100 },
    })
    expect(await overview()).toMatchObject({
      reserve: null,
      unassignedExpenses: { paid: 80 },
      total: { paid: 80, forecast: 80 },
    })
  })

  it("keeps items to their event", async () => {
    await request(items(), olga, {
      name: "Autobus",
      categoryId: category.TRANSPORT,
      calculation: "FIXED",
      amount: 1,
    })
    const [, second] = await eventsOf("organizator@example.com")
    const other = await prisma.costCategory.findFirstOrThrow({
      where: { eventId: second.id, defaultKey: "OTHER" },
    })

    expect(await overview(second.id)).toEqual({
      itemCount: 0,
      hasUnassignedExpenses: false,
      reserve: null,
      reserveSummary: null,
      participantCount: expect.any(Number),
      categories: [],
      categorySummaries: [],
      unassignedExpenses: { categoryId: other.id, paid: 0, expenses: [] },
      total: { plan: 0, paid: 0, forecast: 0 },
      incomes: [],
      estimate: {
        averagePrice: expect.any(Number),
        priceSource: expect.any(String),
        capacity: expect.any(Number),
      },
      result: {
        collected: expect.any(Number),
        expectedIncome: expect.any(Number),
        expectedBalance: expect.any(Number),
        otherIncome: 0,
        costs: 0,
        paid: 0,
        remaining: 0,
        balance: expect.any(Number),
        overpayments: expect.any(Number),
      },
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
      calculation: "FIXED",
      amount: 100,
      ...change,
    })

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ code })
    expect(await prisma.costItem.count()).toBe(0)
  })

  it("refuses a category of another event, another organization or an unknown one", async () => {
    const [, sibling] = await eventsOf("organizator@example.com")
    const { id: siblingCategory } = await prisma.costCategory.findFirstOrThrow({
      where: { eventId: sibling.id },
    })
    for (const categoryId of [siblingCategory, foreignCategory, "unknown-category"]) {
      const response = await request(items(), olga, {
        name: "Autobus",
        categoryId,
        calculation: "FIXED",
        amount: 1,
      })
      expect(response.status).toBe(403)
    }
    expect(await prisma.costItem.count()).toBe(0)
  })

  it("is closed to other organizations, participants and visitors", async () => {
    const body = {
      name: "Autobus",
      categoryId: category.TRANSPORT,
      calculation: "FIXED",
      amount: 1,
    }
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
      calculation: "FIXED",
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
    expect(result.total).toEqual({ plan: 60_000, paid: 0, forecast: 60_000 })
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
      calculation: "FIXED",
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
      const body = { name: "Autobus", categoryId, calculation: "FIXED", amount: 100 }
      expect((await change("PUT", `${items()}/${bus}`, olga, body)).status).toBe(403)
    }
    expect(await prisma.costItem.findUniqueOrThrow({ where: { id: bus } })).toMatchObject({
      categoryId: category.TRANSPORT,
      calculation: "FIXED",
    })
  })

  it("deletes an item and takes it out of the totals", async () => {
    await add("Pronájem areálu", category.VENUE, 45_000)
    const bus = await add("Autobus", category.TRANSPORT, 12_000)

    const response = await change("DELETE", `${items()}/${bus}?expenseCount=0&expenseTotal=0`, olga)

    expect(response.status).toBe(204)
    const result = await overview()
    expect(result.itemCount).toBe(1)
    expect(result.categories.map((group) => group.name)).toEqual(["Prostory"])
    expect(result.total).toEqual({ plan: 45_000, paid: 0, forecast: 45_000 })
    expect(
      (await change("DELETE", `${items()}/${bus}?expenseCount=0&expenseTotal=0`, olga)).status,
    ).toBe(403)
  })

  it("answers 403 for an unknown item and for an item of another event", async () => {
    const bus = await add("Autobus", category.TRANSPORT, 100)
    const [, second] = await eventsOf("organizator@example.com")
    const body = { name: "Vlak", categoryId: category.TRANSPORT, calculation: "FIXED", amount: 1 }

    for (const path of [`${items()}/unknown-item`, `${items(second.id)}/${bus}`]) {
      for (const response of [
        await change("PUT", path, olga, body),
        await change("DELETE", `${path}?expenseCount=0&expenseTotal=0`, olga),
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
    const body = { name: "Vlak", categoryId: category.TRANSPORT, calculation: "FIXED", amount: 1 }
    const [foreign] = await eventsOf("organizator2@example.com")

    for (const [cookie, status] of [
      [ondrej, 403],
      [participant, 403],
      [undefined, 401],
    ] as const) {
      expect((await change("PUT", `${items()}/${bus}`, cookie, body)).status).toBe(status)
      expect(
        (await change("DELETE", `${items()}/${bus}?expenseCount=0&expenseTotal=0`, cookie)).status,
      ).toBe(status)
    }
    // A foreign item under the organizer's own event is refused too.
    const own = { ...body, categoryId: foreignCategory, calculation: "FIXED" }
    expect((await change("PUT", `${items(foreign.id)}/${bus}`, ondrej, own)).status).toBe(403)
    expect(
      (await change("DELETE", `${items(foreign.id)}/${bus}?expenseCount=0&expenseTotal=0`, ondrej))
        .status,
    ).toBe(403)
    expect(await prisma.costItem.findMany()).toMatchObject([{ id: bus, name: "Autobus" }])
  })

  describe("price × participants and price × quantity (US-816, US-817)", () => {
    let participationEventId: string
    let foodId: string
    let organizationId: string
    let termIds: string[]

    const apply = async (
      terms: { termId: string; status: ApplicationTermStatus; priceCzk?: number }[],
      event = participationEventId,
    ): Promise<string> => {
      const { id } = await prisma.application.create({
        data: {
          organizationId,
          eventId: event,
          accessToken: randomUUID(),
          firstName: "Test",
          lastName: "Účastník",
          birthDate: new Date("2010-01-01"),
          gender: "FEMALE",
          email: `cost-${randomUUID()}@example.com`,
          consentAt: new Date(),
          terms: {
            create: terms.map((term) => ({ priceCzk: 1000, ...term, organizationId })),
          },
        },
      })
      return id
    }

    const makeEvent = async (name: string, terms: number): Promise<[string, string[]]> => {
      const event = await prisma.event.create({
        data: {
          organizationId,
          name,
          publicToken: randomUUID(),
          costCategories: { create: defaultCostCategories(organizationId) },
        },
      })
      const ids: string[] = []
      for (let number = 1; number <= terms; number += 1) {
        const term = await prisma.term.create({
          data: {
            organizationId,
            eventId: event.id,
            number,
            startsOn: new Date("2027-07-01"),
            endsOn: new Date("2027-07-08"),
            priceCzk: 1000,
          },
        })
        ids.push(term.id)
      }
      return [event.id, ids]
    }

    const create = async (body: object): Promise<string> => {
      const response = await request(items(participationEventId), olga, {
        name: "Strava",
        categoryId: foodId,
        ...body,
      })
      expect(response.status).toBe(201)
      return ((await response.json()) as { id: string }).id
    }

    const listed = async () => {
      const result = await overview(participationEventId)
      return { ...result, items: result.categories.flatMap((group) => group.items) }
    }

    const setStatus = async (applicationId: string, termId: string, status: string) => {
      const response = await change(
        "PATCH",
        `/organizer/applications/${applicationId}/terms/${termId}/status`,
        olga,
        { status, confirmOverCapacity: true },
      )
      expect(response.status).toBe(204)
    }

    beforeEach(async () => {
      organizationId = (await eventsOf("organizator@example.com"))[0].organizationId
      ;[participationEventId, termIds] = await makeEvent("Účasti", 2)
      foodId = (
        await prisma.costCategory.findFirstOrThrow({
          where: { eventId: participationEventId, defaultKey: "FOOD" },
        })
      ).id
    })

    it("counts confirmed and archived applications in all terms of the event (D-215)", async () => {
      const [first, second] = termIds
      // Two terms of one participant are two participations.
      await apply([
        { termId: first, status: "CONFIRMED" },
        { termId: second, status: "ARCHIVED" },
      ])
      await apply([{ termId: second, status: "CONFIRMED" }])
      for (const status of ["TO_EVALUATE", "WAITLISTED", "CANCELLED"] as const) {
        await apply([{ termId: first, status }])
      }
      const [otherEvent, [otherTerm]] = await makeEvent("Jiná akce", 1)
      await apply([{ termId: otherTerm, status: "CONFIRMED" }], otherEvent)

      const foodId = await create({ calculation: "PER_PARTICIPANT", amount: 2_090 })

      const result = await listed()
      expect(result.participantCount).toBe(3)
      expect(result.items).toEqual([
        {
          id: foodId,
          name: "Strava",
          calculation: "PER_PARTICIPANT",
          amount: 2_090,
          quantity: null,
          participantCount: 3,
          plan: 6_270,
          paid: 0,
          forecast: 6_270,
          closed: false,
          saved: 0,
          expenses: [],
        },
      ])
      expect(result.total).toEqual({ plan: 6_270, paid: 0, forecast: 6_270 })
    })

    it("reports the closing change for current participations and only the item's own expenses", async () => {
      const [first, second] = termIds
      await apply([{ termId: first, status: "CONFIRMED" }])
      const id = await create({ calculation: "PER_PARTICIPANT", amount: 100 })
      expect((await listed()).total.forecast).toBe(100)

      await apply([{ termId: second, status: "CONFIRMED" }])
      const path = `${items(participationEventId)}/${id}`
      const reserve = await prisma.eventReserve.create({
        data: { eventId: participationEventId, organizationId, amount: 100 },
      })
      expect((await request(`${path}/expenses`, olga, { amount: 20 })).status).toBe(201)
      const draw = { amount: 80, fromReserve: true, reserveId: reserve.id, reserveBalance: 100 }
      expect((await request(`${path}/expenses`, olga, draw)).status).toBe(201)

      for (const [action, forecastChange] of [
        ["close", -180],
        ["close", 0],
        ["reopen", 180],
        ["reopen", 0],
      ] as const) {
        const response = await request(`${path}/${action}`, olga, {})
        expect(response.status).toBe(200)
        expect(await response.json()).toEqual({ forecastChange })
      }
    })

    it("gives the average price and the capacity the break-even point counts with (D-216)", async () => {
      const [first, second] = termIds
      await prisma.term.update({ where: { id: second }, data: { priceCzk: 4_000 } })
      await prisma.room.create({
        data: { organizationId, termId: first, name: "1", capacity: 6, gender: "FEMALE" },
      })

      expect((await overview(participationEventId)).estimate).toEqual({
        averagePrice: 2_500,
        priceSource: "TERMS",
        capacity: 6,
      })

      await apply([
        { termId: first, status: "CONFIRMED", priceCzk: 5_000 },
        { termId: second, status: "ARCHIVED", priceCzk: 5_400 },
      ])
      await apply([{ termId: first, status: "WAITLISTED", priceCzk: 100 }])
      await prisma.term.update({ where: { id: second }, data: { cancelledAt: new Date() } })

      expect((await overview(participationEventId)).estimate).toEqual({
        averagePrice: 5_200,
        priceSource: "PARTICIPATIONS",
        capacity: 6,
      })
    })

    it("computes the event result per term, including refunds and unassigned costs (US-827)", async () => {
      const [first, second] = termIds
      const { id: recordedById } = await prisma.user.findUniqueOrThrow({
        where: { email: "organizator@example.com" },
      })
      const pay = async (
        applicationId: string,
        termId: string,
        amounts: number[],
        cancelledAmount?: number,
      ): Promise<void> => {
        const { id: applicationTermId } = await prisma.applicationTerm.findUniqueOrThrow({
          where: { applicationId_termId: { applicationId, termId } },
        })
        await prisma.payment.createMany({
          data: amounts.map((amountCzk) => ({
            applicationTermId,
            organizationId,
            recordedById,
            receiptId: randomUUID(),
            amountCzk,
            cancelledAt: amountCzk === cancelledAmount ? new Date() : null,
          })),
        })
      }
      const confirmed = { termId: first, status: "CONFIRMED" as const, priceCzk: 5_200 }
      const dual = await apply([confirmed, { ...confirmed, termId: second, status: "ARCHIVED" }])
      await pay(dual, first, [6_100, -500])
      // A receipt cancelled on the archived term contributes nothing.
      await pay(dual, second, [4_400, 800], 800)
      // Fill the rest of the 96 participations. Some have paid, others have not.
      for (let index = 0; index < 94; index += 1) {
        const application = await apply([confirmed])
        if (index < 77) await pay(application, first, [5_200])
      }
      for (const [status, amount] of [
        ["CANCELLED", 2_000],
        ["WAITLISTED", 1_000],
        ["TO_EVALUATE", 1_800],
      ] as const) {
        const application = await apply([{ ...confirmed, status }])
        await pay(application, first, [amount])
      }
      const plans = [
        { calculation: "FIXED", amount: 180_000, paid: 90_000 },
        { calculation: "FIXED", amount: 30_000, paid: 10_000 },
        { calculation: "PER_PARTICIPANT", amount: 2_090, paid: 95_000 },
        { calculation: "PER_COUNT", amount: 6_000, quantity: 8, paid: 20_000 },
        { calculation: "PER_PARTICIPANT", amount: 10, paid: 0 },
      ]
      for (const { paid, ...item } of plans) {
        const costItemId = await create(item)
        if (paid) {
          expect(
            (
              await request(`${items(participationEventId)}/${costItemId}/expenses`, olga, {
                amount: paid,
              })
            ).status,
          ).toBe(201)
        }
      }
      const result = await overview(participationEventId)
      expect(result.participantCount).toBe(96)
      expect(result.result).toEqual({
        collected: 410_000,
        expectedIncome: 498_400,
        expectedBalance: 38_800,
        otherIncome: 0,
        costs: 459_600,
        paid: 215_000,
        remaining: 244_600,
        balance: -49_600,
        overpayments: 5_200,
      })
      const total = (rows: { forecast: number; paid: number }[]) => ({
        forecast: rows.reduce((sum, row) => sum + row.forecast, 0),
        paid: rows.reduce((sum, row) => sum + row.paid, 0),
      })
      expect(total(result.categorySummaries)).toEqual({ forecast: 459_600, paid: 215_000 })

      await prisma.expense.create({
        data: {
          eventId: participationEventId,
          organizationId,
          amount: 700,
          date: new Date("2026-11-20"),
        },
      })
      expect((await overview(participationEventId)).result).toEqual({
        ...result.result,
        costs: 460_300,
        paid: 215_700,
        balance: -50_300,
        expectedBalance: 38_100,
      })
      const { categorySummaries } = await overview(participationEventId)
      expect(total(categorySummaries)).toEqual({ forecast: 460_300, paid: 215_700 })
      expect(categorySummaries[categorySummaries.length - 1]).toMatchObject({
        name: "Ostatní",
        forecast: 700,
        paid: 700,
      })
    })

    it("recounts the plan after a confirmation and a cancellation", async () => {
      const application = await apply([{ termId: termIds[0], status: "TO_EVALUATE" }])
      await create({ calculation: "PER_PARTICIPANT", amount: 500 })
      expect((await listed()).total.plan).toBe(0)

      await setStatus(application, termIds[0], "CONFIRMED")
      expect((await listed()).total.plan).toBe(500)

      await setStatus(application, termIds[0], "CANCELLED")
      expect((await listed()).total.plan).toBe(0)
    })

    it("plans price × quantity whatever the applications", async () => {
      await create({ calculation: "PER_COUNT", amount: 6_000, quantity: 8 })
      await apply([{ termId: termIds[0], status: "CONFIRMED" }])

      expect((await listed()).items[0]).toMatchObject({
        calculation: "PER_COUNT",
        amount: 6_000,
        quantity: 8,
        participantCount: null,
        plan: 48_000,
        forecast: 48_000,
      })
    })

    it("changes the calculation and keeps a quantity only for price × quantity", async () => {
      await apply([{ termId: termIds[0], status: "CONFIRMED" }])
      const id = await create({ calculation: "FIXED", amount: 100 })

      for (const [body, quantity, plan] of [
        [{ calculation: "PER_COUNT", amount: 100, quantity: 0 }, 0, 0],
        [{ calculation: "PER_COUNT", amount: 100, quantity: 3 }, 3, 300],
        [{ calculation: "PER_PARTICIPANT", amount: 70, quantity: 3 }, null, 70],
        [{ calculation: "FIXED", amount: 90 }, null, 90],
      ] as const) {
        const response = await change("PUT", `${items(participationEventId)}/${id}`, olga, {
          name: "Strava",
          categoryId: foodId,
          ...body,
        })
        expect(response.status).toBe(200)
        const result = await listed()
        expect(result.items[0]).toMatchObject({ quantity, plan })
        expect(result.total).toEqual({ plan, paid: 0, forecast: plan })
      }
    })

    it.each([
      [{ calculation: "PER_PARTICIPANT", amount: -1 }, "COST_ITEM_AMOUNT_INVALID"],
      [{ calculation: "PER_COUNT", amount: -1, quantity: 1 }, "COST_ITEM_AMOUNT_INVALID"],
      [{ calculation: "PER_COUNT", amount: 1 }, "COST_ITEM_QUANTITY_INVALID"],
      [{ calculation: "PER_COUNT", amount: 1, quantity: -1 }, "COST_ITEM_QUANTITY_INVALID"],
      [{ calculation: "PER_COUNT", amount: 1, quantity: 1.5 }, "COST_ITEM_QUANTITY_INVALID"],
      [{ calculation: "PER_COUNT", amount: 1, quantity: 100_001 }, "COST_ITEM_QUANTITY_TOO_HIGH"],
      [{ calculation: "PER_NIGHT", amount: 1 }, "VALIDATION_FAILED"],
      [{ amount: 1 }, "VALIDATION_FAILED"],
    ])("rejects a new and a changed item %j", async (invalid, code) => {
      const id = await create({ calculation: "FIXED", amount: 100 })
      const body = { name: "Strava", categoryId: foodId, ...invalid }

      for (const response of [
        await request(items(participationEventId), olga, body),
        await change("PUT", `${items(participationEventId)}/${id}`, olga, body),
      ]) {
        expect(response.status).toBe(400)
        expect(await response.json()).toMatchObject({ code })
      }
      expect(await prisma.costItem.findMany()).toMatchObject([{ id, amount: 100 }])
    })

    it("refuses an item that would make the totals inexact and keeps the list readable", async () => {
      const largest = {
        calculation: "PER_COUNT",
        amount: 100_000_000,
        quantity: 100_000,
      } as const
      await prisma.costItem.createMany({
        data: Array.from({ length: 900 }, () => ({
          ...largest,
          name: "Maximum",
          categoryId: foodId,
          eventId: participationEventId,
          organizationId,
        })),
      })
      const small = await create({ calculation: "FIXED", amount: 1 })
      const body = { name: "Strava", categoryId: foodId, ...largest }

      for (const response of [
        await request(items(participationEventId), olga, body),
        await change("PUT", `${items(participationEventId)}/${small}`, olga, body),
      ]) {
        expect(response.status).toBe(400)
        expect(await response.json()).toMatchObject({ code: "VALIDATION_FAILED" })
      }
      expect((await listed()).total.plan).toBe(9_000_000_000_000_001)
    })
  })

  it("deletes the items with their event", async () => {
    const [own] = await eventsOf("organizator@example.com")
    const empty = await prisma.event.create({
      data: {
        organizationId: own.organizationId,
        name: "Prázdná",
        publicToken: "cost-items",
        costCategories: { create: defaultCostCategories(own.organizationId) },
      },
      include: { costCategories: true },
    })
    await request(items(empty.id), olga, {
      name: "Autobus",
      categoryId: empty.costCategories[0].id,
      calculation: "FIXED",
      amount: 1,
    })
    expect(await prisma.costItem.count()).toBe(1)

    await prisma.event.delete({ where: { id: empty.id } })

    expect(await prisma.costItem.count()).toBe(0)
  })
})
