import { PrismaService } from "@/core/prisma/prisma.service"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

type Amounts = { plan: number; paid: number; forecast: number }
type Expense = { id: string; version: string }
type Draw = Expense & { amount: number; costItemId: string | null }
type Overview = {
  categories: { items: (Amounts & { id: string; expenses: Expense[] })[] }[]
  unassignedExpenses: { paid: number; expenses: Expense[] }
  categorySummaries: { name: string; forecast: number; paid: number }[]
  reserveSummary: { forecast: number; paid: number } | null
  reserve:
    | (Amounts & {
        id: string
        amount: number
        remaining: number
        overdrawn: number
        closed: boolean
        saved: number
        expenses: Draw[]
      })
    | null
  total: Amounts
  result: { costs: number; paid: number }
}

describe("budget reserve (integration)", () => {
  let prisma: PrismaService
  let olga: string
  let ondrej: string
  let eventId: string
  let foreignEventId: string
  let transport: string
  let bus: string

  const send = (method: string, path: string, cookie?: string, body?: unknown): Promise<Response> =>
    fetch(api(path), {
      method,
      headers: {
        "Accept-Language": "cs",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })

  const event = (id = eventId): string => `/organizer/events/${id}`
  const reservePath = (id = eventId): string => `${event(id)}/economics/reserve`
  const putReserve = (
    amount: unknown,
    reserveId?: string,
    originalAmount?: unknown,
  ): Promise<Response> => send("PUT", reservePath(), olga, { amount, reserveId, originalAmount })
  const changeState = (
    reserveId: string,
    action: "close" | "reopen",
    cookie = olga,
  ): Promise<Response> => send("POST", `${reservePath()}/${action}?reserveId=${reserveId}`, cookie)
  const createReserve = async (amount: number): Promise<string> => {
    const response = await putReserve(amount)
    expect(response.status).toBe(200)
    return ((await response.json()) as { id: string }).id
  }
  const deletionPath = (reserveId: string, originalAmount: number): string =>
    `${reservePath()}?reserveId=${reserveId}&originalAmount=${originalAmount}`
  const overview = async (): Promise<Overview> =>
    (await (await send("GET", `${event()}/cost-items`, olga)).json()) as Overview
  const listedDraw = async (): Promise<Draw> => (await overview()).reserve!.expenses[0]
  const deleteExpense = (path: string, version: string): Promise<Response> =>
    send("DELETE", `${path}?version=${encodeURIComponent(version)}`, olga)
  const code = async (response: Response): Promise<string> =>
    ((await response.json()) as { code: string }).code

  const draw = async (
    amount: number,
    itemId: string | null,
    extra: { fromReserve?: boolean } = {},
  ): Promise<Response> => {
    const reserve = extra.fromReserve === false ? null : (await overview()).reserve
    return send(
      "POST",
      itemId ? `${event()}/cost-items/${itemId}/expenses` : `${event()}/expenses`,
      olga,
      {
        amount,
        date: "2026-11-25",
        fromReserve: true,
        ...(reserve && { reserveId: reserve.id, reserveBalance: reserve.amount - reserve.paid }),
        ...extra,
      },
    )
  }

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    olga = await signIn("organizator@example.com", "password1")
    ondrej = await signIn("organizator2@example.com", "password2")
    const eventOf = (email: string): Promise<{ id: string }> =>
      prisma.event.findFirstOrThrow({
        where: { organization: { members: { some: { user: { email } } } } },
        orderBy: { createdAt: "asc" },
      })
    eventId = (await eventOf("organizator@example.com")).id
    foreignEventId = (await eventOf("organizator2@example.com")).id
    transport = (
      await prisma.costCategory.findFirstOrThrow({ where: { eventId, defaultKey: "TRANSPORT" } })
    ).id
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  beforeEach(async () => {
    await prisma.expense.deleteMany()
    await prisma.eventReserve.deleteMany()
    await prisma.costItem.deleteMany()
    const response = await send("POST", `${event()}/cost-items`, olga, {
      name: "Autobus",
      categoryId: transport,
      calculation: "FIXED",
      amount: 30_000,
    })
    bus = ((await response.json()) as { id: string }).id
  })

  describe("the reserve itself", () => {
    it("adds the reserve and plans it into the costs of the event", async () => {
      expect((await putReserve(20_000)).status).toBe(200)

      const { reserve, total, result } = await overview()
      expect(reserve).toMatchObject({
        amount: 20_000,
        plan: 20_000,
        paid: 0,
        forecast: 20_000,
        remaining: 20_000,
        overdrawn: 0,
        closed: false,
      })
      expect(total).toEqual({ plan: 50_000, paid: 0, forecast: 50_000 })
      expect(result.costs).toBe(50_000)
    })

    it("changes the amount of the one reserve of the event", async () => {
      const id = await createReserve(20_000)
      const response = await putReserve(25_000, id, 20_000)
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({ id })

      expect(await prisma.eventReserve.count({ where: { eventId } })).toBe(1)
      expect((await overview()).reserve?.amount).toBe(25_000)
    })

    const seedNearLimit = async (): Promise<void> => {
      const { organizationId } = await prisma.costItem.findUniqueOrThrow({
        where: { id: bus },
        select: { organizationId: true },
      })
      // Together with the bus these items leave exactly 10 991 CZK below MAX_SAFE_INTEGER.
      await prisma.costItem.createMany({
        data: Array.from({ length: 901 }, (_, index) => ({
          eventId,
          organizationId,
          categoryId: transport,
          name: "Maximum",
          calculation: "PER_COUNT" as const,
          amount: index === 900 ? 71_992_547 : 100_000_000,
          quantity: 100_000,
        })),
      })
    }

    const expectRejected = async (response: Response): Promise<void> => {
      expect(response.status).toBe(400)
      expect(await code(response)).toBe("VALIDATION_FAILED")
    }

    it("keeps a correction after a stale save and accepts its own retry without rewriting", async () => {
      const id = await createReserve(100)
      const correction = (): Promise<Response> => putReserve(25_000, id, 100)
      expect((await correction()).status).toBe(200)
      const corrected = await prisma.eventReserve.findUniqueOrThrow({ where: { id } })
      expect(corrected.amount).toBe(25_000)

      const stale = await putReserve(100, id, 100)
      expect(stale.status).toBe(409)
      expect(await code(stale)).toBe("COST_RESERVE_CHANGED")
      await expectRejected(await putReserve(100, id))
      await expectRejected(await putReserve(100, id, "25000"))
      const retry = await correction()
      expect(retry.status).toBe(200)
      expect(await retry.json()).toEqual({ id })
      expect(await prisma.eventReserve.findUniqueOrThrow({ where: { id } })).toEqual(corrected)
    })

    it("accepts only one of two concurrent changes based on the same amount", async () => {
      const id = await createReserve(0)
      const responses = await Promise.all([putReserve(100, id, 0), putReserve(250, id, 0)])
      expect(responses.map(({ status }) => status).sort()).toEqual([200, 409])
      const winner = responses[0].status === 200 ? 0 : 1
      expect(await code(responses[1 - winner])).toBe("COST_RESERVE_CHANGED")
      expect((await overview()).reserve?.amount).toBe(winner === 0 ? 100 : 250)
    })

    it("keeps the plan exact when adding or editing either the reserve or an item", async () => {
      await seedNearLimit()
      await expectRejected(await putReserve(10_992))
      const id = await createReserve(10_990)
      expect((await putReserve(10_991, id, 10_990)).status).toBe(200)
      await expectRejected(await putReserve(10_992, id, 10_991))

      const items = `${event()}/cost-items`
      const item = { name: "Autobus", categoryId: transport, calculation: "FIXED" }
      await expectRejected(await send("POST", items, olga, { ...item, amount: 1 }))
      await expectRejected(await send("PUT", `${items}/${bus}`, olga, { ...item, amount: 30_001 }))
      expect((await overview()).total.plan).toBe(Number.MAX_SAFE_INTEGER)
    })

    it("allows an exact overdraft but rolls back a larger draw or edit", async () => {
      await seedNearLimit()
      const reserveId = await createReserve(10_989)
      await expectRejected(await draw(10_993, null))
      const saved = await draw(10_991, null)
      expect(saved.status).toBe(201)
      const { id } = (await saved.json()) as { id: string }
      const edit = await send("PUT", `${event()}/expenses/${id}`, olga, {
        amount: 10_993,
        date: "2026-11-25",
        originalFromReserve: true,
        originalAmount: 10_991,
        originalReserveId: reserveId,
        originalVersion: (await listedDraw()).version,
        fromReserve: true,
        reserveId,
        reserveBalance: 10_989,
      })
      await expectRejected(edit)
      expect(await overview()).toMatchObject({
        reserve: { paid: 10_991, overdrawn: 2, expenses: [{ id, amount: 10_991 }] },
        total: { forecast: Number.MAX_SAFE_INTEGER },
      })
    })

    it("includes existing unassigned costs when increasing the reserve or item plan", async () => {
      await seedNearLimit()
      expect((await draw(2, null, { fromReserve: false })).status).toBe(201)
      await expectRejected(await putReserve(10_991))
      const id = await createReserve(10_989)
      await expectRejected(await putReserve(10_991, id, 10_989))
      const item = { name: "Autobus", categoryId: transport, calculation: "FIXED", amount: 30_002 }
      await expectRejected(await send("PUT", `${event()}/cost-items/${bus}`, olga, item))
      expect(await overview()).toMatchObject({
        reserve: { id, amount: 10_989 },
        unassignedExpenses: { paid: 2 },
        total: { plan: Number.MAX_SAFE_INTEGER - 2, forecast: Number.MAX_SAFE_INTEGER },
      })
    })

    it("replaces a draw on edit and checks the new funding source before saving", async () => {
      await seedNearLimit()
      const reserveId = await createReserve(10_991)
      const { id } = (await (await draw(10_991, null)).json()) as { id: string }
      const path = `${event()}/expenses/${id}`
      const edit = {
        amount: 2,
        date: "2026-11-25",
        originalFromReserve: true,
        originalReserveId: reserveId,
        originalAmount: 10_991,
        originalVersion: (await listedDraw()).version,
      }
      const result = await send("PUT", path, olga, {
        ...edit,
        fromReserve: true,
        reserveId,
        reserveBalance: 10_991,
      })
      expect(result.status).toBe(200)
      await expectRejected(
        await send("PUT", path, olga, {
          ...edit,
          originalAmount: 2,
          originalVersion: (await listedDraw()).version,
          fromReserve: false,
        }),
      )
      expect(await overview()).toMatchObject({
        reserve: { paid: 2, expenses: [{ id, amount: 2 }] },
        unassignedExpenses: { paid: 0 },
        total: { forecast: Number.MAX_SAFE_INTEGER },
      })
    })

    it.each(["reserve", "item"])("checks the forecast before reopening a %s", async (source) => {
      await seedNearLimit()
      const reserveId = await createReserve(10_991)
      const change = (action: "close" | "reopen"): Promise<Response> =>
        source === "reserve"
          ? changeState(reserveId, action)
          : send("POST", `${event()}/cost-items/${bus}/${action}`, olga)
      expect((await change("close")).ok).toBe(true)
      const saved = await draw(2, null, { fromReserve: false })
      expect(saved.status).toBe(201)
      const { id } = (await saved.json()) as { id: string }
      await expectRejected(await change("reopen"))
      const savedAmount = source === "reserve" ? 10_991 : 30_000
      const current = await overview()
      expect(current.total.forecast).toBe(Number.MAX_SAFE_INTEGER - savedAmount + 2)
      const [{ version }] = current.unassignedExpenses.expenses
      expect((await deleteExpense(`${event()}/expenses/${id}`, version)).status).toBe(204)
      expect((await change("reopen")).ok).toBe(true)
      expect((await overview()).total.forecast).toBe(Number.MAX_SAFE_INTEGER)
    })

    it("keeps the first successful creation when two add dialogs submit together", async () => {
      const responses = await Promise.all([putReserve(100), putReserve(250)])
      expect(responses.map(({ status }) => status).sort()).toEqual([200, 409])
      const winner = responses[0].status === 200 ? 0 : 1
      expect(await code(responses[1 - winner])).toBe("COST_RESERVE_CHANGED")
      expect((await overview()).reserve?.amount).toBe(winner === 0 ? 100 : 250)
    })

    it("does not recreate a removed reserve or edit, close or reopen its replacement", async () => {
      const oldId = await createReserve(100)
      expect((await send("DELETE", deletionPath(oldId, 100), olga)).status).toBe(204)
      expect((await putReserve(200, oldId)).status).toBe(403)
      expect((await overview()).reserve).toBeNull()

      const id = await createReserve(25_000)
      expect((await putReserve(200, oldId)).status).toBe(403)
      expect((await changeState(oldId, "close")).status).toBe(403)
      expect((await send("POST", `${reservePath()}/close`, olga)).status).toBe(403)
      expect((await overview()).reserve).toMatchObject({ id, amount: 25_000, closed: false })
      expect((await changeState(id, "close")).status).toBe(200)
      expect((await changeState(oldId, "reopen")).status).toBe(403)
      expect((await send("POST", `${reservePath()}/reopen`, olga)).status).toBe(403)
      expect((await overview()).reserve).toMatchObject({ id, amount: 25_000, closed: true })
    })

    it.each([
      [0, 200],
      [100_000_000, 200],
    ])("takes %i", async (amount, status) => {
      expect((await putReserve(amount)).status).toBe(status)
    })

    it.each([
      [-1, "COST_RESERVE_AMOUNT_INVALID"],
      [1.5, "COST_RESERVE_AMOUNT_INVALID"],
      ["20000", "COST_RESERVE_AMOUNT_INVALID"],
      [100_000_001, "COST_RESERVE_AMOUNT_TOO_HIGH"],
    ])("refuses %p with %s", async (amount, error) => {
      const response = await putReserve(amount)

      expect(response.status).toBe(400)
      expect(await code(response)).toBe(error)
      expect(await prisma.eventReserve.count()).toBe(0)
    })

    it("deletes an unused reserve even when closed and leaves ordinary expenses alone", async () => {
      const id = await createReserve(20_000)
      const path = deletionPath(id, 20_000)
      await draw(300, bus, { fromReserve: false })
      expect((await changeState(id, "close")).status).toBe(200)
      expect((await send("DELETE", path, olga)).status).toBe(204)
      expect(await overview()).toMatchObject({
        reserve: null,
        reserveSummary: null,
        total: { plan: 30_000, paid: 300, forecast: 30_000 },
      })
      expect((await send("DELETE", path, olga)).status).toBe(403)
    })

    it("keeps a correction to the same reserve until deletion is confirmed again", async () => {
      const id = await createReserve(100)
      const path = deletionPath(id, 100)
      expect((await putReserve(25_000, id, 100)).status).toBe(200)
      const stale = await send("DELETE", path, olga)
      expect(stale.status).toBe(409)
      expect(await code(stale)).toBe("COST_RESERVE_CHANGED")
      expect((await overview()).reserve).toMatchObject({ id, amount: 25_000 })
      expect((await send("DELETE", deletionPath(id, 25_000), olga)).status).toBe(204)
    })

    it("requires an explicit whole amount even when deleting a zero reserve", async () => {
      const id = await createReserve(0)
      const path = `${reservePath()}?reserveId=${id}`
      await expectRejected(await send("DELETE", path, olga))
      for (const value of ["", "%20", "-1", "0.5", "0e1", "0x0", "0&originalAmount=0"]) {
        await expectRejected(await send("DELETE", `${path}&originalAmount=${value}`, olga))
      }
      expect((await send("DELETE", deletionPath(id, 0), olga)).status).toBe(204)
    })

    it("keeps a replacement reserve when the confirmed ID is stale or missing", async () => {
      const path = deletionPath(await createReserve(20_000), 20_000)
      expect((await send("DELETE", path, olga)).status).toBe(204)
      const replacement = await createReserve(25_000)
      for (const target of [path, reservePath()]) {
        const response = await send("DELETE", target, olga)
        expect(response.status).toBe(403)
        expect(await code(response)).toBe("FORBIDDEN")
      }
      expect((await overview()).reserve).toMatchObject({ id: replacement, amount: 25_000 })
    })

    it.each([true, false])("refuses deletion with a draw, assigned=%s", async (assigned) => {
      const path = deletionPath(await createReserve(0), 0)
      await draw(100, assigned ? bus : null)
      const response = await send("DELETE", path, olga)
      expect(response.status).toBe(409)
      expect(await code(response)).toBe("COST_RESERVE_HAS_EXPENSES")
      expect((await overview()).reserve).toMatchObject({ amount: 0, paid: 100 })
    })

    it("serializes deletion with a concurrent first draw", async () => {
      const reserveId = await createReserve(20_000)
      const [remove, record] = await Promise.all([
        send("DELETE", deletionPath(reserveId, 20_000), olga),
        send("POST", `${event()}/expenses`, olga, {
          amount: 100,
          fromReserve: true,
          reserveId,
          reserveBalance: 20_000,
        }),
      ])
      expect([
        [204, 400],
        [409, 201],
      ]).toContainEqual([remove.status, record.status])
      const { reserve } = await overview()
      if (remove.status === 204) {
        expect(reserve).toBeNull()
        expect(await prisma.expense.count({ where: { eventId } })).toBe(0)
      } else {
        expect(reserve?.paid).toBe(100)
      }
    })

    it("answers 401 without signing in", async () => {
      expect((await send("DELETE", deletionPath("unknown", 0))).status).toBe(401)
      expect((await send("PUT", reservePath(), undefined, { amount: 1 })).status).toBe(401)
    })
  })

  describe("expenses drawn from it", () => {
    let reserveId: string
    beforeEach(async () => {
      reserveId = await createReserve(20_000)
    })

    it("counts a draw for an item in the reserve, not in the item or the costs twice", async () => {
      const response = await draw(4750, bus)

      expect(response.status).toBe(201)
      expect(((await response.json()) as { forecastChange: number }).forecastChange).toBe(0)
      const { reserve, categories, total, result } = await overview()
      const item = categories.flatMap(({ items }) => items).find(({ id }) => id === bus)!
      expect(item).toMatchObject({ paid: 0, forecast: 30_000, expenses: [] })
      expect(reserve).toMatchObject({ paid: 4750, remaining: 15_250, forecast: 20_000 })
      expect(reserve?.expenses).toEqual([
        expect.objectContaining({
          amount: 4750,
          costItemId: bus,
          fromReserve: true,
          version: expect.stringMatching(/\S/),
        }),
      ])
      expect(total).toEqual({ plan: 50_000, paid: 4750, forecast: 50_000 })
      expect(result).toMatchObject({ costs: 50_000, paid: 4750 })
    })

    it("splits the categories: the draw for an item to its category, the rest to the reserve", async () => {
      await draw(4750, bus)

      const { categorySummaries, reserveSummary, total } = await overview()
      expect(categorySummaries).toEqual([expect.objectContaining({ forecast: 34_750, paid: 4750 })])
      expect(reserveSummary).toEqual({ forecast: 15_250, paid: 0 })
      const rows =
        categorySummaries.reduce((sum, { forecast }) => sum + forecast, 0) +
        (reserveSummary?.forecast ?? 0)
      expect(rows).toBe(total.forecast)
    })

    it("counts a draw without an item in the reserve, not among the unassigned expenses", async () => {
      expect((await draw(6000, null)).status).toBe(201)

      const { reserve, unassignedExpenses } = await overview()
      expect(reserve).toMatchObject({ paid: 6000, remaining: 14_000 })
      expect(unassignedExpenses).toMatchObject({ paid: 0, expenses: [] })
    })

    it("excludes the item's draws when calculating how much an ordinary expense adds", async () => {
      await draw(4750, bus)
      const ordinary = await draw(29_000, bus, { fromReserve: false })
      expect(await ordinary.json()).toMatchObject({ forecastChange: 0 })
      const extra = await draw(2000, bus, { fromReserve: false })
      expect(await extra.json()).toMatchObject({ forecastChange: 1000 })
    })

    it("keeps an expense of the item that is not from the reserve in the item", async () => {
      await draw(4750, bus, { fromReserve: false })

      const { reserve, categories } = await overview()
      expect(reserve?.paid).toBe(0)
      expect(categories.flatMap(({ items }) => items).find(({ id }) => id === bus)).toMatchObject({
        paid: 4750,
      })
    })

    it("saves an overdrawing draw and counts the overdraw into the costs", async () => {
      await draw(4750, bus)
      const response = await draw(20_000, null)

      expect(response.status).toBe(201)
      expect(((await response.json()) as { forecastChange: number }).forecastChange).toBe(4750)
      const { reserve, total } = await overview()
      expect(reserve).toMatchObject({
        paid: 24_750,
        forecast: 24_750,
        overdrawn: 4750,
        remaining: 0,
      })
      expect(total.forecast).toBe(30_000 + 24_750)
    })

    it("changes a draw back to an ordinary expense and the other way", async () => {
      const { id } = (await (await draw(4750, bus)).json()) as { id: string }
      const path = `${event()}/cost-items/${bus}/expenses/${id}`

      const ordinary = await send("PUT", path, olga, {
        amount: 4750,
        date: "2026-11-25",
        originalFromReserve: true,
        originalReserveId: reserveId,
        originalAmount: 4750,
        originalVersion: (await listedDraw()).version,
        fromReserve: false,
      })
      expect(ordinary.status).toBe(200)
      const current = await overview()
      expect(current.reserve?.paid).toBe(0)
      const item = current.categories.flatMap(({ items }) => items).find(({ id }) => id === bus)!

      expect(
        (
          await send("PUT", path, olga, {
            amount: 5000,
            date: "2026-11-25",
            originalFromReserve: false,
            originalAmount: 4750,
            originalVersion: item.expenses[0].version,
            fromReserve: true,
            reserveId,
            reserveBalance: 20_000,
          })
        ).status,
      ).toBe(200)
      expect((await overview()).reserve?.paid).toBe(5000)
    })

    it("returns an unassigned draw to ordinary expenses and allows deleting the empty reserve", async () => {
      const { id } = (await (await draw(4750, null)).json()) as { id: string }
      const result = await send("PUT", `${event()}/expenses/${id}`, olga, {
        amount: 4750,
        date: "2026-11-25",
        originalFromReserve: true,
        originalReserveId: reserveId,
        originalAmount: 4750,
        originalVersion: (await listedDraw()).version,
        fromReserve: false,
      })
      expect(result.status).toBe(200)
      const current = await overview()
      expect(current).toMatchObject({
        reserve: { paid: 0, expenses: [] },
        unassignedExpenses: { paid: 4750, expenses: [{ id }] },
      })
      expect((await send("DELETE", deletionPath(reserveId, 20_000), olga)).status).toBe(204)
    })

    it("protects draws linked to a closed item until the item reopens", async () => {
      const { id } = (await (await draw(4750, bus)).json()) as { id: string }
      const item = `${event()}/cost-items/${bus}`
      const path = `${item}/expenses/${id}`
      const edit = {
        amount: 100,
        date: "2026-11-25",
        originalFromReserve: true,
        originalReserveId: reserveId,
        originalAmount: 4750,
        originalVersion: (await listedDraw()).version,
        fromReserve: true,
        reserveId,
        reserveBalance: 20_000,
      }
      expect((await send("POST", `${item}/close`, olga)).status).toBe(200)
      for (const response of [
        await draw(100, bus),
        await send("PUT", path, olga, edit),
        await send("PUT", path, olga, { ...edit, fromReserve: false }),
        await send("DELETE", path, olga),
      ]) {
        expect(response.status).toBe(409)
        expect(await code(response)).toBe("COST_ITEM_CLOSED")
      }
      expect((await overview()).reserve?.paid).toBe(4750)
      expect((await send("POST", `${item}/reopen`, olga)).status).toBe(200)
      expect((await send("PUT", path, olga, edit)).status).toBe(200)
      expect((await deleteExpense(path, (await listedDraw()).version)).status).toBe(204)
    })

    it("requires confirmation of all expenses and an open reserve before deleting their item", async () => {
      await draw(4750, bus)
      await draw(250, bus, { fromReserve: false })
      const path = `${event()}/cost-items/${bus}`
      const confirmed = `${path}?expenseCount=2&expenseTotal=5000`
      const stale = await send("DELETE", `${path}?expenseCount=1&expenseTotal=250`, olga)
      expect(stale.status).toBe(409)
      expect(await stale.json()).toMatchObject({
        code: "COST_ITEM_EXPENSES_CHANGED",
        params: { count: "2", total: "5000" },
      })
      expect((await changeState(reserveId, "close")).status).toBe(200)
      const blocked = await send("DELETE", confirmed, olga)
      expect(blocked.status).toBe(409)
      expect(await code(blocked)).toBe("COST_RESERVE_CLOSED")
      expect((await overview()).reserve?.paid).toBe(4750)
      expect((await changeState(reserveId, "reopen")).status).toBe(200)
      expect((await send("DELETE", confirmed, olga)).status).toBe(204)
      expect((await overview()).reserve?.paid).toBe(0)
    })

    it.each([true, false])(
      "keeps a corrected ordinary expense when deleting an earlier draw (item=%s)",
      async (assigned) => {
        expect((await draw(80, assigned ? bus : null)).status).toBe(201)
        const { id, version } = await listedDraw()
        const path = assigned
          ? `${event()}/cost-items/${bus}/expenses/${id}`
          : `${event()}/expenses/${id}`
        const missing = await send("DELETE", path, olga)
        expect(missing.status).toBe(400)
        expect(await code(missing)).toBe("VALIDATION_FAILED")

        const move = await send("PUT", path, olga, {
          amount: 150,
          date: "2026-11-25",
          originalFromReserve: true,
          originalReserveId: reserveId,
          originalAmount: 80,
          originalVersion: version,
          fromReserve: false,
        })
        expect(move.status).toBe(200)
        const stale = await deleteExpense(path, version)
        expect(stale.status).toBe(409)
        expect(await code(stale)).toBe("COST_EXPENSE_CHANGED")
        const current = await overview()
        expect(current.reserve?.expenses).toEqual([])
        const ordinary = assigned
          ? current.categories.flatMap(({ items }) => items).find(({ id }) => id === bus)!
          : current.unassignedExpenses
        expect(ordinary).toMatchObject({ paid: 150, expenses: [{ id, amount: 150 }] })
        expect((await deleteExpense(path, ordinary.expenses[0].version)).status).toBe(204)
      },
    )

    it("deletes a draw and gives the reserve its amount back", async () => {
      expect((await draw(4750, null)).status).toBe(201)
      const { id, version } = await listedDraw()

      expect((await deleteExpense(`${event()}/expenses/${id}`, version)).status).toBe(204)
      expect((await overview()).reserve).toMatchObject({ paid: 0, remaining: 20_000 })
    })

    it("refuses a draw on an event without a reserve", async () => {
      await prisma.expense.deleteMany()
      await prisma.eventReserve.deleteMany()

      const response = await draw(100, bus)

      expect(response.status).toBe(400)
      expect(await code(response)).toBe("COST_EXPENSE_RESERVE_MISSING")
      expect(await prisma.expense.count()).toBe(0)
    })
  })

  describe("closing it", () => {
    let reserveId: string
    beforeEach(async () => {
      reserveId = await createReserve(20_000)
      await draw(6000, null)
    })

    it("counts only the draws once it is closed and the whole amount again once reopened", async () => {
      const close = await changeState(reserveId, "close")
      expect(close.status).toBe(200)
      expect(await close.json()).toEqual({ forecastChange: -14_000 })
      expect(await (await changeState(reserveId, "close")).json()).toEqual({ forecastChange: 0 })
      let { reserve, total } = await overview()
      expect(reserve).toMatchObject({ closed: true, forecast: 6000, saved: 14_000 })
      expect(total.forecast).toBe(36_000)

      const reopen = await changeState(reserveId, "reopen")
      expect(reopen.status).toBe(200)
      expect(await reopen.json()).toEqual({ forecastChange: 14_000 })
      expect(await (await changeState(reserveId, "reopen")).json()).toEqual({ forecastChange: 0 })
      ;({ reserve, total } = await overview())
      expect(reserve).toMatchObject({ closed: false, forecast: 20_000, saved: 0 })
      expect(total.forecast).toBe(50_000)
    })

    it("takes no change, no new draw and no change of a draw until it is reopened", async () => {
      const { id } = (await overview()).reserve?.expenses[0] as Draw
      expect((await changeState(reserveId, "close")).status).toBe(200)

      for (const response of [
        await putReserve(30_000, reserveId),
        await draw(100, null),
        await draw(100, bus),
        await send("PUT", `${event()}/expenses/${id}`, olga, {
          amount: 1,
          date: "2026-11-25",
          originalFromReserve: true,
          fromReserve: true,
        }),
        await send("PUT", `${event()}/expenses/${id}`, olga, {
          amount: 1,
          date: "2026-11-25",
          originalFromReserve: true,
          fromReserve: false,
        }),
        await send("DELETE", `${event()}/expenses/${id}`, olga),
      ]) {
        expect(response.status).toBe(409)
        expect(await code(response)).toBe("COST_RESERVE_CLOSED")
      }
      expect((await overview()).reserve).toMatchObject({ amount: 20_000, paid: 6000 })
    })

    it("does not touch an ordinary expense while it is closed", async () => {
      expect((await changeState(reserveId, "close")).status).toBe(200)

      const response = await draw(100, bus, { fromReserve: false })

      expect(response.status).toBe(201)
    })

    it("answers 403 for an event without a reserve", async () => {
      await prisma.expense.deleteMany()
      await prisma.eventReserve.deleteMany()

      expect((await changeState(reserveId, "close")).status).toBe(403)
      expect((await changeState(reserveId, "reopen")).status).toBe(403)
    })
  })

  describe("of another organization", () => {
    it("answers 403 and changes nothing", async () => {
      const reserveId = await createReserve(20_000)

      const attempts = [
        await send("PUT", reservePath(), ondrej, { amount: 1 }),
        await send("DELETE", deletionPath(reserveId, 20_000), ondrej),
        await changeState(reserveId, "close", ondrej),
        await changeState(reserveId, "reopen", ondrej),
        await send("PUT", reservePath(foreignEventId), olga, { amount: 1 }),
        await send("POST", `${reservePath(foreignEventId)}/close?reserveId=${reserveId}`, olga),
      ]

      for (const response of attempts) expect(response.status).toBe(403)
      expect((await overview()).reserve).toMatchObject({ amount: 20_000, closed: false })
      expect(await prisma.eventReserve.count({ where: { eventId: foreignEventId } })).toBe(0)
    })
  })
})
