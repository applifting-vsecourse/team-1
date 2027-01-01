import { PrismaService } from "@/core/prisma/prisma.service"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { isoDate } from "@/shared/utils/iso-date"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

type ListedExpense = {
  id: string
  version: string
  amount: number
  date: string
  description: string | null
  receipts: { id: string; fileName: string; contentType: string }[]
}

type Amounts = { plan: number; paid: number; forecast: number }
type Overview = {
  categories: {
    forecast: number
    items: (Amounts & {
      id: string
      closed: boolean
      saved: number
      expenses: ListedExpense[]
    })[]
  }[]
  unassignedExpenses: { categoryId: string; paid: number; expenses: ListedExpense[] }
  reserve: { expenses: ListedExpense[] } | null
  total: Amounts
}

describe("expenses of cost items (integration)", () => {
  let prisma: PrismaService
  let olga: string
  let ondrej: string
  let eventId: string
  let foreignEventId: string
  let categoryId: string
  let otherCategoryId: string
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

  /** The confirmation the delete dialog sends: how many expenses and for how much (D-285). */
  const confirmed = (count: number, total: number) => `?expenseCount=${count}&expenseTotal=${total}`

  const unassigned = (event = eventId) => `/organizer/events/${event}/expenses`
  const reservePath = (): string => `/organizer/events/${eventId}/economics/reserve`

  const addReserve = async (amount: number): Promise<string> => {
    const response = await send("PUT", reservePath(), olga, { amount })
    expect(response.status).toBe(200)
    return ((await response.json()) as { id: string }).id
  }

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

  const expenseVersion = async (id: string): Promise<string> => {
    const { categories, reserve, unassignedExpenses } = await overview()
    const all = [
      ...categories.flatMap(({ items }) => items.flatMap((item) => item.expenses)),
      ...unassignedExpenses.expenses,
      ...(reserve?.expenses ?? []),
    ]
    return all.find((expense) => expense.id === id)!.version
  }

  const deleteExpense = (path: string, version: string): Promise<Response> =>
    send("DELETE", `${path}?version=${encodeURIComponent(version)}`, olga)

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
    const category = (defaultKey: "VENUE" | "OTHER") =>
      prisma.costCategory.findFirstOrThrow({
        where: { eventId: own.id, defaultKey },
      })
    categoryId = (await category("VENUE")).id
    otherCategoryId = (await category("OTHER")).id
  })

  beforeEach(async () => {
    await prisma.expense.deleteMany()
    await prisma.eventReserve.deleteMany()
    await prisma.costItem.deleteMany()
    venue = await addItem("Pronájem areálu", 180_000)
    bus = await addItem("Autobus", 5_000)
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR8kAAAAASUVORK5CYII=",
    "base64",
  )

  // One-page PDF with an empty page.
  const pdf = Buffer.from(
    "JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA3MiA3Ml0gPj4KZW5kb2JqCnhyZWYKMCA0CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAwOSAwMDAwMCBuIAowMDAwMDAwMDU4IDAwMDAwIG4gCjAwMDAwMDAxMTUgMDAwMDAgbiAKdHJhaWxlcgo8PCAvU2l6ZSA0IC9Sb290IDEgMCBSID4+CnN0YXJ0eHJlZgoxODQKJSVFT0YK",
    "base64",
  )

  const attach = (
    method: "PUT" | "POST",
    path: string,
    data: Uint8Array<ArrayBuffer>,
    name: string,
    type = "image/png",
    cookie = olga,
  ) => {
    const body = new FormData()
    body.set("payload", JSON.stringify({ amount: 120, date: "2026-11-20" }))
    body.set("receipt", new Blob([data], { type }), name)
    return fetch(api(path), { method, headers: { Cookie: cookie }, body })
  }

  it.each([
    { scope: "with a cost item", hasItem: true },
    { scope: "without a cost item", hasItem: false },
  ])("manages one private receipt for an expense $scope", async ({ hasItem }) => {
    const path = hasItem ? expenses() : unassigned()
    const listedExpenses = async () =>
      hasItem ? (await listed()).expenses : (await overview()).unassignedExpenses.expenses
    const create = await attach("POST", path, Uint8Array.from(png), "účtenka.png")
    expect(create.status).toBe(201)
    const { id, forecastChange } = (await create.json()) as { id: string; forecastChange: number }
    expect(forecastChange).toBe(hasItem ? 0 : 120)
    const photo = `/organizer/events/${eventId}/expenses/${id}/receipt`
    const edit = `${path}/${id}`
    expect(await listedExpenses()).toEqual([
      {
        id,
        version: expect.stringMatching(/\S/),
        amount: 120,
        date: "2026-11-20",
        description: null,
        receipts: [{ id, fileName: "účtenka.png", contentType: "image/png" }],
        receiptFileName: "účtenka.png",
        receiptContentType: "image/png",
      },
    ])
    const received = await send("GET", photo, olga)
    expect(received.status).toBe(200)
    expect(received.headers.get("content-type")).toContain("image/png")
    expect(received.headers.get("cache-control")).toBe("private, no-store")
    expect(Buffer.from(await received.arrayBuffer())).toEqual(png)
    expect((await send("GET", photo)).status).toBe(401)
    expect((await send("GET", photo, ondrej)).status).toBe(403)
    expect(
      (await send("GET", `/organizer/events/${foreignEventId}/expenses/${id}/receipt`, ondrej))
        .status,
    ).toBe(403)
    expect(
      (await attach("PUT", edit, Uint8Array.from(png), "foreign.png", "image/png", ondrej)).status,
    ).toBe(403)
    expect((await send("PUT", edit, olga, { amount: 121, date: "2026-11-20" })).status).toBe(200)
    expect((await send("GET", photo, olga)).status).toBe(200)

    expect(
      (await attach("PUT", edit, Uint8Array.from(pdf), "faktura.pdf", "application/pdf")).status,
    ).toBe(200)
    expect(await prisma.expenseReceipt.count({ where: { expenseId: id } })).toBe(1)
    expect((await listedExpenses())[0]).toMatchObject({
      receiptFileName: "faktura.pdf",
      receiptContentType: "application/pdf",
    })
    const invoice = await send("GET", photo, olga)
    expect(invoice.status).toBe(200)
    expect(invoice.headers.get("content-type")).toContain("application/pdf")
    expect(invoice.headers.get("cache-control")).toBe("private, no-store")
    expect(Buffer.from(await invoice.arrayBuffer())).toEqual(pdf)
    expect((await send("GET", photo)).status).toBe(401)
    expect((await send("GET", photo, ondrej)).status).toBe(403)

    for (let attempt = 0; attempt < 2; attempt++) {
      expect(
        (await send("PUT", edit, olga, { amount: 120, date: "2026-11-20", removeReceipt: true }))
          .status,
      ).toBe(200)
    }
    expect((await send("GET", photo, olga)).status).toBe(404)
    const [withoutReceipt] = await listedExpenses()
    expect(withoutReceipt).not.toHaveProperty("receiptFileName")

    expect((await attach("PUT", edit, Uint8Array.from(png), "again.png")).status).toBe(200)
    const stale = await deleteExpense(edit, withoutReceipt.version)
    expect(stale.status).toBe(409)
    expect(await code(stale)).toBe("COST_EXPENSE_CHANGED")
    expect((await send("GET", photo, olga)).status).toBe(200)
    expect((await deleteExpense(edit, await expenseVersion(id))).status).toBe(204)
    expect(await prisma.expenseReceipt.count({ where: { expenseId: id } })).toBe(0)
    expect((await send("GET", photo, olga)).status).toBe(403)
  })

  const attachBatch = (
    method: "PUT" | "POST",
    path: string,
    files: { name: string; data?: Buffer; type?: string }[],
    payload: object = { amount: 120, date: "2026-11-20" },
  ): Promise<Response> => {
    const body = new FormData()
    body.set("payload", JSON.stringify(payload))
    for (const { name, data = png, type = "image/png" } of files) {
      body.append("receipts", new Blob([Uint8Array.from(data)], { type }), name)
    }
    return fetch(api(path), { method, headers: { Cookie: olga }, body })
  }

  it.each([
    { scope: "with a cost item", hasItem: true },
    { scope: "without a cost item", hasItem: false },
  ])("appends and removes receipts individually $scope", async ({ hasItem }) => {
    const path = hasItem ? expenses() : unassigned()
    const listedExpenses = async (): Promise<ListedExpense[]> =>
      hasItem ? (await listed()).expenses : (await overview()).unassignedExpenses.expenses
    const created = await attachBatch("POST", path, [
      { name: "druhá.png" },
      { name: "první.pdf", data: pdf, type: "application/pdf" },
    ])
    expect(created.status).toBe(201)
    const { id } = (await created.json()) as { id: string }
    const [{ receipts }] = await listedExpenses()
    expect(receipts).toEqual([
      { id: expect.any(String), fileName: "druhá.png", contentType: "image/png" },
      { id: expect.any(String), fileName: "první.pdf", contentType: "application/pdf" },
    ])
    const [image, invoice] = receipts
    const receiptUrl = `${unassigned()}/${id}/receipts`
    const received = await send("GET", `${receiptUrl}/${invoice.id}?download=1`, olga)
    expect(received.status).toBe(200)
    expect(received.headers.get("content-disposition")).toMatch(/^attachment;/)
    expect(Buffer.from(await received.arrayBuffer())).toEqual(pdf)
    expect((await send("GET", `${receiptUrl}/${invoice.id}`)).status).toBe(401)
    expect((await send("GET", `${receiptUrl}/${invoice.id}`, ondrej)).status).toBe(403)

    const edit = `${path}/${id}`
    const changed = await attachBatch("PUT", edit, [{ name: "třetí.png" }], {
      amount: 125,
      date: "2026-11-20",
      removeReceiptIds: [image.id],
    })
    expect(changed.status).toBe(200)
    expect((await send("GET", `${receiptUrl}/${image.id}`, olga)).status).toBe(403)
    const [updated] = await listedExpenses()
    expect(updated).toMatchObject({
      amount: 125,
      receipts: [
        invoice,
        { id: expect.any(String), fileName: "třetí.png", contentType: "image/png" },
      ],
    })

    expect(
      (
        await send("PUT", edit, olga, {
          amount: 125,
          date: "2026-11-20",
          removeReceiptIds: [updated.receipts[1].id],
        })
      ).status,
    ).toBe(200)
    expect((await listedExpenses())[0].receipts).toEqual([invoice])

    expect((await attach("PUT", edit, Uint8Array.from(png), "legacy.png")).status).toBe(200)
    expect((await listedExpenses())[0].receipts.map((receipt) => receipt.fileName)).toEqual([
      "první.pdf",
      "legacy.png",
    ])
    expect(
      (
        await send("PUT", edit, olga, {
          amount: 125,
          date: "2026-11-20",
          removeReceipt: true,
        })
      ).status,
    ).toBe(200)
    expect((await listedExpenses())[0].receipts).toEqual([invoice])
  })

  it.each([true, false])("retries lost upload responses with item=%s", async (assigned) => {
    const path = assigned ? expenses() : unassigned()
    const files = [{ name: "same.png" }, { name: "same.png" }]
    const payload = {
      amount: 120,
      date: "2026-11-20",
      draftKey: crypto.randomUUID(),
      receiptKeys: [crypto.randomUUID(), crypto.randomUUID()],
    }
    const partial = { amount: payload.amount, receiptKeys: payload.receiptKeys }
    expect((await attachBatch("POST", path, files, partial)).status).toBe(400)
    const create = (): Promise<Response> => attachBatch("POST", path, files, payload)
    const first = await create()
    expect(first.status).toBe(201)
    const created = (await first.json()) as { id: string }
    const replay = { id: created.id, replayed: true, forecastChange: 0 }
    expect(await (await create()).json()).toEqual(replay)
    const list = async (): Promise<ListedExpense[]> =>
      assigned ? (await listed()).expenses : (await overview()).unassignedExpenses.expenses
    expect((await attachBatch("POST", path, files, { ...payload, amount: 200 })).status).toBe(409)
    expect(await (await create()).json()).toEqual(replay)
    expect(await list()).toHaveLength(1)
    const [{ receipts }] = await list()
    expect(receipts).toHaveLength(2)
    const edit = path + "/" + created.id
    const change = {
      ...payload,
      amount: 150,
      removeReceiptIds: [receipts[0].id],
      receiptKeys: [crypto.randomUUID(), crypto.randomUUID()],
    }
    expect((await attachBatch("PUT", edit, files, change)).status).toBe(200)
    expect((await attachBatch("PUT", edit, files, change)).status).toBe(403)
    const { removeReceiptIds, ...retry } = change
    expect(removeReceiptIds).toEqual([receipts[0].id])
    expect((await attachBatch("PUT", edit, files, { ...retry, amount: 160 })).status).toBe(200)
    const [updated] = await list()
    expect(updated.amount).toBe(160)
    expect(updated.receipts).toHaveLength(3)
    expect(updated.receipts[0]).toEqual(receipts[1])
    const discard = { amount: 160, date: payload.date, removeReceiptKeys: [change.receiptKeys[0]] }
    expect((await send("PUT", edit, olga, discard)).status).toBe(200)
    expect((await send("PUT", edit, olga, discard)).status).toBe(200)
    expect((await list())[0].receipts).toEqual([receipts[1], updated.receipts[2]])
  })

  it("does not attribute later item costs to a retried ordinary expense", async () => {
    await addReserve(100)
    const payload = { amount: 4000, fromReserve: false, draftKey: crypto.randomUUID() }
    const first = await record(payload, bus)
    expect(first.forecastChange).toBe(0)
    expect((await record({ amount: 2500 }, bus)).forecastChange).toBe(1500)
    expect(await record(payload, bus)).toEqual({ id: first.id, replayed: true, forecastChange: 0 })
    expect((await listed(bus)).expenses).toHaveLength(2)
  })

  it("keeps a single ordinary expense when a reserve appears after its response is lost", async () => {
    const input = { amount: 80, draftKey: crypto.randomUUID() }
    const first = await send("POST", unassigned(), olga, input)
    expect(first.status).toBe(201)
    const { id } = (await first.json()) as { id: string }
    const reserveId = await addReserve(100)
    const retry = await send("POST", unassigned(), olga, {
      ...input,
      fromReserve: true,
      reserveId,
      reserveBalance: 100,
    })
    expect(retry.status).toBe(409)
    expect(await code(retry)).toBe("COST_EXPENSE_ALREADY_RECORDED")
    expect(await overview()).toMatchObject({
      unassignedExpenses: { expenses: [{ id }] },
      reserve: { expenses: [] },
      total: { paid: 80 },
    })
  })

  it.each([true, false])(
    "keeps a concurrent change of funding source when editing a description (item=%s)",
    async (assigned) => {
      const reserveId = await addReserve(100)
      const path = assigned ? expenses(bus) : unassigned()
      const input = { amount: 80, date: "2026-11-20", description: "Fuel" }
      const created = await send("POST", path, olga, input)
      expect(created.status).toBe(201)
      const { id } = (await created.json()) as { id: string }
      const edit = (body: object) => send("PUT", `${path}/${id}`, olga, { ...input, ...body })
      const draw = { fromReserve: true, reserveId, reserveBalance: 100 }
      const move = {
        ...draw,
        originalFromReserve: false,
        originalAmount: input.amount,
        originalVersion: await expenseVersion(id),
      }
      expect((await edit(move)).status).toBe(200)
      expect((await edit(move)).status).toBe(200)
      const before = await overview()
      expect(before.reserve?.expenses).toMatchObject([{ id, amount: 80 }])
      const stale = await edit({
        description: "New",
        fromReserve: false,
        originalFromReserve: false,
      })
      expect(stale.status).toBe(409)
      expect(await code(stale)).toBe("COST_EXPENSE_SOURCE_CHANGED")
      expect((await edit({ description: "Old client" })).status).toBe(409)
      expect(await overview()).toEqual(before)

      const undo = {
        fromReserve: false,
        originalFromReserve: true,
        originalAmount: input.amount,
        originalReserveId: reserveId,
        originalVersion: before.reserve!.expenses[0].version,
      }
      expect((await edit(undo)).status).toBe(200)
      expect((await edit(undo)).status).toBe(200)
      const reverse = await edit({ ...undo, ...draw, description: "New" })
      expect(reverse.status).toBe(409)
      expect(await code(reverse)).toBe("COST_EXPENSE_SOURCE_CHANGED")
      expect((await overview()).reserve?.expenses).toEqual([])
    },
  )

  it.each([
    { assigned: true, fromReserve: true, correction: { description: "Diesel" } },
    { assigned: false, fromReserve: false, correction: { date: "2026-11-21" } },
  ])(
    "keeps a concurrent $correction when switching funding source (item=$assigned)",
    async ({ assigned, fromReserve, correction }) => {
      const reserveId = await addReserve(100)
      const path = assigned ? expenses(bus) : unassigned()
      const input = { amount: 80, date: "2026-11-20", description: "Fuel" }
      const draw = { fromReserve: true, reserveId, reserveBalance: 100 }
      const source = fromReserve ? draw : { fromReserve: false }
      const created = await send("POST", path, olga, { ...input, ...source })
      expect(created.status).toBe(201)
      const { id } = (await created.json()) as { id: string }
      const edit = (body: object): Promise<Response> => send("PUT", `${path}/${id}`, olga, body)
      const original = {
        ...input,
        originalAmount: input.amount,
        originalFromReserve: fromReserve,
        originalReserveId: fromReserve ? reserveId : undefined,
        originalVersion: await expenseVersion(id),
      }
      const move = { ...original, ...(fromReserve ? { fromReserve: false } : draw) }
      const missing = await edit({ ...move, originalVersion: undefined })
      expect(missing.status).toBe(400)
      expect(await code(missing)).toBe("VALIDATION_FAILED")

      expect((await edit({ ...original, ...source, ...correction })).status).toBe(200)
      const corrected = await overview()
      for (const body of [move, { ...original, ...source }]) {
        const stale = await edit(body)
        expect(stale.status).toBe(409)
        expect(await code(stale)).toBe("COST_EXPENSE_CHANGED")
      }
      expect(await overview()).toEqual(corrected)

      const fresh = { ...move, ...correction, originalVersion: await expenseVersion(id) }
      expect((await edit(fresh)).status).toBe(200)
      expect((await edit(fresh)).status).toBe(200)
      const moved = fromReserve
        ? (await listed(bus)).expenses
        : (await overview()).reserve?.expenses
      expect(moved).toMatchObject([{ id, ...input, ...correction }])
    },
  )

  it.each([true, false])(
    "preserves a corrected draw when a stale description is saved (item=%s)",
    async (assigned) => {
      const reserveId = await addReserve(100)
      const path = assigned ? expenses(bus) : unassigned()
      const draw = {
        amount: 80,
        date: "2026-11-20",
        fromReserve: true,
        reserveId,
        reserveBalance: 100,
      }
      const created = await send("POST", path, olga, draw)
      expect(created.status).toBe(201)
      const { id } = (await created.json()) as { id: string }
      const edit = {
        ...draw,
        originalFromReserve: true,
        originalReserveId: reserveId,
        originalAmount: 80,
        originalVersion: await expenseVersion(id),
      }
      const save = (changes: object) => send("PUT", `${path}/${id}`, olga, { ...edit, ...changes })
      expect((await save({ amount: 150 })).status).toBe(200)
      expect((await save({ amount: 150 })).status).toBe(200)
      const before = await overview()
      expect(before.reserve).toMatchObject({ paid: 150, overdrawn: 50 })
      const stale = await save({ description: "Fuel" })
      expect(stale.status).toBe(409)
      expect(await code(stale)).toBe("COST_EXPENSE_AMOUNT_CHANGED")
      expect((await save({ originalAmount: undefined })).status).toBe(400)
      const missing = await save({ originalVersion: undefined })
      expect(missing.status).toBe(400)
      expect(await code(missing)).toBe("VALIDATION_FAILED")
      expect(await overview()).toEqual(before)
    },
  )

  it("does not remove an expense from the replacement reserve with an old confirmation", async () => {
    const first = await addReserve(100)
    const input = {
      amount: 80,
      date: "2026-11-20",
      fromReserve: true,
      reserveId: first,
      reserveBalance: 100,
    }
    const created = await send("POST", unassigned(), olga, input)
    expect(created.status).toBe(201)
    const { id } = (await created.json()) as { id: string }
    const path = `${unassigned()}/${id}`
    const undo = {
      amount: 80,
      date: input.date,
      originalAmount: 80,
      originalVersion: await expenseVersion(id),
      originalReserveId: first,
      originalFromReserve: true,
      fromReserve: false,
    }
    expect((await send("PUT", path, olga, undo)).status).toBe(200)
    const remove = `${reservePath()}?reserveId=${first}&originalAmount=100`
    expect((await send("DELETE", remove, olga)).status).toBe(204)
    const second = await addReserve(100)
    const move = {
      ...input,
      reserveId: second,
      originalAmount: 80,
      originalFromReserve: false,
      originalVersion: await expenseVersion(id),
    }
    expect((await send("PUT", path, olga, move)).status).toBe(200)
    const before = await overview()
    expect(before.reserve).toMatchObject({ id: second, paid: 80 })
    const deletion = await deleteExpense(path, undo.originalVersion)
    expect(deletion.status).toBe(409)
    expect(await code(deletion)).toBe("COST_EXPENSE_CHANGED")
    const stale = await send("PUT", path, olga, undo)
    expect(stale.status).toBe(409)
    expect(await code(stale)).toBe("COST_EXPENSE_SOURCE_CHANGED")
    expect((await send("PUT", path, olga, { ...undo, originalReserveId: undefined })).status).toBe(
      400,
    )
    expect(await overview()).toEqual(before)
    const fresh = {
      ...undo,
      originalReserveId: second,
      originalVersion: before.reserve!.expenses[0].version,
    }
    expect((await send("PUT", path, olga, fresh)).status).toBe(200)
  })

  it("rejects draws with missing or stale previews and allows a confirmed overdraft", async () => {
    const reserveId = await addReserve(100)
    const draw = { amount: 80, fromReserve: true, reserveId, reserveBalance: 100 }
    for (const invalid of [
      { ...draw, reserveId: undefined },
      { ...draw, reserveBalance: undefined },
      { ...draw, reserveBalance: 1.5 },
    ]) {
      const response = await send("POST", unassigned(), olga, invalid)
      expect(response.status).toBe(400)
      expect(await code(response)).toBe("VALIDATION_FAILED")
    }
    const replaced = await send("POST", unassigned(), olga, { ...draw, reserveId: "previous" })
    expect(replaced.status).toBe(409)
    expect(await code(replaced)).toBe("COST_RESERVE_CHANGED")
    const first = await record(draw)
    const later = { ...draw, amount: 50, draftKey: crypto.randomUUID() }
    const stale = await send("POST", unassigned(), olga, later)
    expect(stale.status).toBe(409)
    expect(await code(stale)).toBe("COST_RESERVE_CHANGED")
    expect((await overview()).reserve?.expenses).toHaveLength(1)
    const retry = await send("POST", unassigned(), olga, { ...later, reserveBalance: 20 })
    expect(retry.status).toBe(201)
    expect(await retry.json()).toMatchObject({ forecastChange: 30 })

    const edit = `${expenses()}/${first.id}`
    const change = {
      ...draw,
      amount: 90,
      date: "2026-11-20",
      originalFromReserve: true,
      originalAmount: 80,
      originalReserveId: reserveId,
      originalVersion: await expenseVersion(first.id),
    }
    const outdated = await send("PUT", edit, olga, change)
    expect(outdated.status).toBe(409)
    expect(await code(outdated)).toBe("COST_RESERVE_CHANGED")
    expect((await overview()).reserve).toMatchObject({ paid: 130 })
    expect((await send("PUT", edit, olga, { ...change, reserveBalance: 50 })).status).toBe(200)
    await record({ ...draw, amount: 10, reserveBalance: -40 })
    expect((await overview()).reserve).toMatchObject({ paid: 150, overdrawn: 50 })
  })

  it.each([true, false])(
    "does not attribute a later overdraft to a retried draw without receipts (item=%s)",
    async (assigned) => {
      const reserveId = await addReserve(20_000)
      const path = assigned ? expenses() : unassigned()
      const draw = {
        amount: 15_000,
        date: "2026-11-20",
        fromReserve: true,
        reserveId,
        reserveBalance: 20_000,
        draftKey: crypto.randomUUID(),
      }
      const first = await send("POST", path, olga, draw)
      expect(first.status).toBe(201)
      const created = (await first.json()) as { id: string; forecastChange: number }
      expect(created).toEqual({ id: expect.any(String), forecastChange: 0 })
      const later = await record(
        { amount: 10_000, fromReserve: true, reserveId, reserveBalance: 5000 },
        bus,
      )
      expect(later.forecastChange).toBe(5000)

      const retry = await send("POST", path, olga, draw)
      expect(retry.status).toBe(201)
      expect(await retry.json()).toEqual({ id: created.id, replayed: true, forecastChange: 0 })
      const current = (await overview()).reserve
      expect(current).toMatchObject({ paid: 25_000, overdrawn: 5000 })
      expect(current?.expenses).toHaveLength(2)
    },
  )

  it.each([
    { withReceipt: false, assigned: false },
    { withReceipt: true, assigned: false },
    { withReceipt: false, assigned: true },
    { withReceipt: true, assigned: true },
  ])(
    "never restores a deleted draw (receipt=$withReceipt, item=$assigned)",
    async ({ withReceipt, assigned }) => {
      const path = assigned ? expenses() : unassigned()
      const input = {
        amount: 80,
        date: "2026-11-20",
        fromReserve: true,
        reserveId: await addReserve(100),
        reserveBalance: 100,
        draftKey: crypto.randomUUID(),
        receiptKeys: withReceipt ? [crypto.randomUUID()] : undefined,
      }
      const save = (draftKey = input.draftKey): Promise<Response> =>
        withReceipt
          ? attachBatch("POST", path, [{ name: "fuel.png" }], { ...input, draftKey })
          : send("POST", path, olga, { ...input, draftKey })
      const lookup = (): Promise<Response> =>
        send("GET", `/organizer/events/${eventId}/expense-drafts/${input.draftKey}`, olga)
      const beforeSave = await (await lookup()).json()
      const first = await save()
      expect(first.status).toBe(201)
      const { id } = (await first.json()) as { id: string }
      expect(beforeSave).toEqual({ id: null, expectedId: id })
      expect(await (await lookup()).json()).toEqual({ id, expectedId: id })
      expect(await (await save()).json()).toEqual({ id, replayed: true, forecastChange: 0 })
      const [{ version, receipts }] = (await overview()).reserve!.expenses
      expect(receipts).toHaveLength(withReceipt ? 1 : 0)
      expect((await deleteExpense(`${path}/${id}`, version)).status).toBe(204)
      expect(await (await lookup()).json()).toEqual({ id: null, expectedId: id })
      for (const retry of [
        await save(),
        await send("POST", unassigned(), olga, {
          ...input,
          receiptKeys: undefined,
          fromReserve: false,
        }),
      ]) {
        expect(retry.status).toBe(409)
        expect(await code(retry)).toBe("COST_EXPENSE_DELETED")
      }
      expect((await overview()).reserve).toMatchObject({ paid: 0, expenses: [] })
      expect(await prisma.expenseReceipt.count({ where: { expenseId: id } })).toBe(0)
      expect((await save(crypto.randomUUID())).status).toBe(201)
      expect((await overview()).reserve).toMatchObject({ paid: 80 })
    },
  )

  it("keeps a reserve draw and its receipts intact across retries, closing and unchecking", async () => {
    const reserveId = await addReserve(100)
    const files = [{ name: "one.png" }, { name: "two.png" }]
    const payload = {
      amount: 120,
      date: "2026-11-20",
      fromReserve: true,
      reserveId,
      reserveBalance: 100,
      draftKey: crypto.randomUUID(),
      receiptKeys: [crypto.randomUUID(), crypto.randomUUID()],
    }
    const create = (): Promise<Response> => attachBatch("POST", expenses(), files, payload)
    const lookup = (key = payload.draftKey): Promise<Response> =>
      send("GET", `/organizer/events/${eventId}/expense-drafts/${key}`, olga)
    const beforeSave = await (await lookup()).json()
    const created = (await (await create()).json()) as { id: string; forecastChange: number }
    expect(created.forecastChange).toBe(20)
    expect(beforeSave).toEqual({ id: null, expectedId: created.id })
    expect(await (await lookup()).json()).toEqual({ id: created.id, expectedId: created.id })
    const other = (await (await lookup(crypto.randomUUID())).json()) as { expectedId: string }
    expect(other).toEqual({ id: null, expectedId: expect.any(String) })
    expect(other.expectedId).not.toBe(created.id)
    const changed = await attachBatch("POST", expenses(), files, { ...payload, fromReserve: false })
    expect(changed.status).toBe(409)
    expect(await code(changed)).toBe("COST_EXPENSE_ALREADY_RECORDED")
    expect((await send("POST", `${reservePath()}/close?reserveId=${reserveId}`, olga)).status).toBe(
      200,
    )
    const replay = await create()
    expect(replay.status).toBe(201)
    expect(await replay.json()).toEqual({ id: created.id, replayed: true, forecastChange: 0 })
    const draws = (await overview()).reserve!.expenses
    expect(draws).toHaveLength(1)
    const [{ receipts, version }] = draws
    expect(receipts.map(({ fileName }) => fileName)).toEqual(["one.png", "two.png"])
    const edit = `${expenses()}/${created.id}`
    const change = {
      amount: 120,
      date: payload.date,
      fromReserve: false,
      originalFromReserve: true,
      originalAmount: payload.amount,
      originalReserveId: reserveId,
      originalVersion: version,
    }
    const blocked = await attachBatch("PUT", edit, [{ name: "third.png" }], {
      ...change,
      removeReceiptIds: [receipts[0].id],
    })
    expect(blocked.status).toBe(409)
    expect(await code(blocked)).toBe("COST_RESERVE_CLOSED")
    expect((await overview()).reserve?.expenses).toEqual(draws)
    expect(
      (await send("POST", `${reservePath()}/reopen?reserveId=${reserveId}`, olga)).status,
    ).toBe(200)
    const withReceipt = { ...change, receiptKeys: [crypto.randomUUID()] }
    const save = (): Promise<Response> =>
      attachBatch("PUT", edit, [{ name: "third.png" }], withReceipt)
    expect((await save()).status).toBe(200)
    const saved = await listed()
    expect(saved.expenses).toMatchObject([
      { id: created.id, receipts: [...receipts, { fileName: "third.png" }] },
    ])
    expect((await save()).status).toBe(200)
    expect(await listed()).toEqual(saved)
    expect((await overview()).reserve?.expenses).toEqual([])
  })

  it.each([true, false])(
    "does not restore a deleted receipt on a lost-response retry (unchecking reserve=%s)",
    async (fromReserve) => {
      const path = fromReserve ? expenses() : unassigned()
      const fields = { amount: 80, date: "2026-11-20" }
      const reserveId = fromReserve ? await addReserve(100) : undefined
      const create = await send("POST", path, olga, {
        ...fields,
        fromReserve,
        reserveId,
        reserveBalance: fromReserve ? 100 : undefined,
      })
      expect(create.status).toBe(201)
      const { id } = (await create.json()) as { id: string }
      const edit = `${path}/${id}`
      const upload = {
        ...fields,
        fromReserve: false,
        originalFromReserve: fromReserve,
        originalAmount: fields.amount,
        originalReserveId: reserveId,
        originalVersion: await expenseVersion(id),
        receiptKeys: [crypto.randomUUID()],
      }
      const save = (): Promise<Response> => attachBatch("PUT", edit, [{ name: "fuel.png" }], upload)
      const read = async (): Promise<ListedExpense> =>
        (fromReserve
          ? (await listed()).expenses
          : (await overview()).unassignedExpenses.expenses)[0]
      expect((await save()).status).toBe(200)
      const saved = await read()
      expect(saved.receipts).toHaveLength(1)
      expect((await save()).status).toBe(200)
      expect(await read()).toEqual(saved)

      const remove = await send("PUT", edit, olga, {
        ...fields,
        originalVersion: saved.version,
        removeReceiptIds: [saved.receipts[0].id],
      })
      expect(remove.status).toBe(200)
      const corrected = await read()
      expect(corrected.receipts).toEqual([])
      const retry = await save()
      expect(retry.status).toBe(409)
      expect(await code(retry)).toBe("COST_EXPENSE_CHANGED")
      expect(await read()).toEqual(corrected)
    },
  )

  it("lets a dialog discard only its unconfirmed selection after a lost response", async () => {
    const fields = { amount: 80, date: "2026-11-20" }
    const { id } = await record(fields)
    const edit = `${expenses()}/${id}`
    const input = { ...fields, originalVersion: await expenseVersion(id) }
    const key = crypto.randomUUID()
    const upload = await attachBatch("PUT", edit, [{ name: "lost.png" }], {
      ...input,
      receiptKeys: [key],
    })
    expect(upload.status).toBe(200)
    const discard = { ...input, removeReceiptKeys: [key] }
    expect((await send("PUT", edit, olga, discard)).status).toBe(200)
    const corrected = await listed()
    expect(corrected.expenses[0].receipts).toEqual([])
    expect((await send("PUT", edit, olga, discard)).status).toBe(200)
    expect(await listed()).toEqual(corrected)
  })

  it("rolls back edits that include an invalid upload or a receipt ID from another expense", async () => {
    const created = await attachBatch("POST", expenses(), [{ name: "original.png" }])
    expect(created.status).toBe(201)
    const { id } = (await created.json()) as { id: string }
    const [original] = (await listed()).expenses
    const other = await attachBatch("POST", unassigned(), [{ name: "other.png" }])
    expect(other.status).toBe(201)
    const { id: otherId } = (await other.json()) as { id: string }
    const [
      {
        receipts: [foreign],
      },
    ] = (await overview()).unassignedExpenses.expenses
    const originalReceipt = original.receipts[0]
    const edit = `${expenses()}/${id}`
    const payload = { amount: 140, date: "2026-11-20", removeReceiptIds: [originalReceipt.id] }
    const invalid = await attachBatch(
      "PUT",
      edit,
      [{ name: "valid.png" }, { name: "neplatná.png", data: pdf }],
      payload,
    )
    expect(invalid.status).toBe(400)
    expect(await invalid.json()).toMatchObject({
      code: "COST_RECEIPT_INVALID_TYPE",
      params: { fileName: "neplatná.png" },
    })

    const wrongExpense = await attachBatch("PUT", edit, [{ name: "new.png" }], {
      ...payload,
      removeReceiptIds: [originalReceipt.id, foreign.id],
    })
    expect(wrongExpense.status).toBe(403)
    expect(
      (await send("GET", `${unassigned()}/${otherId}/receipts/${foreign.id}`, olga)).status,
    ).toBe(200)

    const outsideEvent = unassigned(foreignEventId)
    const outside = await attach("POST", outsideEvent, png, "private.png", "image/png", ondrej)
    expect(outside.status).toBe(201)
    const { id: outsideId } = (await outside.json()) as { id: string }
    const outsideReceipt = `${outsideEvent}/${outsideId}/receipts/${outsideId}`
    for (const receiptId of [foreign.id, outsideId, "unknown"]) {
      const wrongReceipt = `${unassigned()}/${id}/receipts/${receiptId}`
      for (const suffix of ["", "?download=1"]) {
        const denied = await send("GET", wrongReceipt + suffix, olga)
        expect(denied.status).toBe(403)
        expect(await denied.json()).toMatchObject({ code: "FORBIDDEN" })
      }
    }
    expect((await send("GET", outsideReceipt, olga)).status).toBe(403)
    expect(
      (
        await send("PUT", edit, olga, {
          ...payload,
          removeReceiptIds: [originalReceipt.id, outsideId],
        })
      ).status,
    ).toBe(403)
    expect((await listed()).expenses).toEqual([original])
    expect((await send("GET", outsideReceipt, ondrej)).status).toBe(200)
  })

  it("limits each upload batch while permitting more attachments across requests", async () => {
    const files = Array.from({ length: 10 }, (_, index) => ({ name: `file-${index}.png` }))
    const overLimit = await attachBatch("POST", expenses(), [...files, { name: "extra.png" }])
    expect(overLimit.status).toBe(400)
    expect((await listed()).expenses).toHaveLength(0)
    const created = await attachBatch("POST", expenses(), files)
    expect(created.status).toBe(201)
    const { id } = (await created.json()) as { id: string }
    const edit = `${expenses()}/${id}`
    const appended = await Promise.all([
      attachBatch("PUT", edit, [{ name: "extra.png" }]),
      attachBatch("PUT", edit, [{ name: "another.png" }]),
    ])
    expect(appended.map(({ status }) => status)).toEqual([200, 200])
    const names = (await listed()).expenses[0].receipts.map(({ fileName }) => fileName)
    expect(names.slice(0, 10)).toEqual(files.map(({ name }) => name))
    expect(names.slice(10).sort()).toEqual(["another.png", "extra.png"])
  })

  it("downloads the private receipt with its original filename", async () => {
    const created = await attach("POST", unassigned(), Uint8Array.from(png), "účtenka.png")
    expect(created.status).toBe(201)
    const { id } = (await created.json()) as { id: string }
    const route = `${unassigned()}/${id}/receipt`
    const download = `${route}?download=1`

    const inline = await send("GET", route, olga)
    expect(inline.status).toBe(200)
    expect(inline.headers.get("content-disposition")).toBe(
      "inline; filename*=UTF-8''%C3%BA%C4%8Dtenka.png",
    )

    const attachment = await send("GET", download, olga)
    expect(attachment.status).toBe(200)
    expect(attachment.headers.get("content-disposition")).toMatch(
      /^attachment;.*filename\*=UTF-8''%C3%BA%C4%8Dtenka\.png$/,
    )
    expect(attachment.headers.get("content-type")).toContain("image/png")
    expect(attachment.headers.get("cache-control")).toBe("private, no-store")
    expect(Buffer.from(await attachment.arrayBuffer())).toEqual(png)
    expect((await send("GET", download)).status).toBe(401)
    expect((await send("GET", download, ondrej)).status).toBe(403)
    expect(
      (await send("GET", `${unassigned(foreignEventId)}/${id}/receipt?download=1`, ondrej)).status,
    ).toBe(403)
  })

  it.each(["scan.txt", `${"x".repeat(110)}.png`])(
    "serves an attachment with the extension matching its stored media type (%s)",
    async (uploadedName) => {
      const created = await attach("POST", unassigned(), Uint8Array.from(png), uploadedName)
      expect(created.status).toBe(201)
      const { id } = (await created.json()) as { id: string }
      const attachment = await send("GET", `${unassigned()}/${id}/receipt?download=1`, olga)
      expect(attachment.status).toBe(200)
      expect(attachment.headers.get("content-disposition")).toMatch(
        /^attachment; filename="[^"]{1,96}\.png"$/,
      )
      expect(attachment.headers.get("content-type")).toContain("image/png")
      expect(Buffer.from(await attachment.arrayBuffer())).toEqual(png)
    },
  )

  it("rejects oversized and wrongly typed receipt bytes without saving the expense", async () => {
    const atLimit = new Uint8Array(5 * 1024 * 1024)
    atLimit.fill(0x20)
    atLimit.set(pdf)
    expect((await attach("POST", expenses(), atLimit, "valid.pdf", "application/pdf")).status).toBe(
      201,
    )
    const tooBig = new Uint8Array(atLimit.length + 1)
    tooBig.set(atLimit)
    const oversized = await attach("POST", expenses(), tooBig, "large.pdf", "application/pdf")
    expect(oversized.status).toBe(400)
    expect(await code(oversized)).toBe("COST_RECEIPT_TOO_LARGE")
    const disguised = await attach(
      "POST",
      expenses(),
      Uint8Array.from(png),
      "image.pdf",
      "application/pdf",
    )
    expect(disguised.status).toBe(400)
    expect(await code(disguised)).toBe("COST_RECEIPT_INVALID_TYPE")
    expect((await listed()).expenses).toHaveLength(1)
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
      {
        id: second.id,
        version: expect.stringMatching(/\S/),
        amount: 90_000,
        date: "2026-11-20",
        description: "Záloha",
        receipts: [],
      },
      {
        id: first.id,
        version: expect.stringMatching(/\S/),
        amount: 96_000,
        date: isoDate(todayInPrague(new Date())),
        description: null,
        receipts: [],
      },
    ])
    expect(await listed(bus)).toMatchObject({ paid: 4_590, forecast: 5_000 })
    const { total, categories } = await overview()
    expect(total).toEqual({ plan: 185_000, paid: 190_590, forecast: 191_000 })
    expect(categories[0].forecast).toBe(191_000)
  })

  it("counts unassigned expenses in Other and adds their full amount once", async () => {
    await record({ amount: 10_000 })
    const date = "2026-11-20"
    const created = await send("POST", unassigned(), olga, {
      amount: 1_250,
      date,
      description: " Lékárnička ",
    })
    expect(created.status).toBe(201)
    const recorded = (await created.json()) as { id: string; forecastChange: number }
    const { id } = recorded
    expect(recorded.forecastChange).toBe(1_250)
    expect(await prisma.expense.findUnique({ where: { id } })).toMatchObject({
      eventId,
      costItemId: null,
    })

    expect(await overview()).toMatchObject({
      categories: [
        { plan: 185_000, paid: 10_000, forecast: 185_000 },
        { id: otherCategoryId, plan: 0, paid: 1_250, forecast: 1_250, items: [] },
      ],
      unassignedExpenses: {
        categoryId: otherCategoryId,
        paid: 1_250,
        expenses: [{ id, amount: 1_250, date, description: "Lékárnička" }],
      },
      total: { plan: 185_000, paid: 11_250, forecast: 186_250 },
    })

    const path = `${unassigned()}/${id}`
    expect((await send("PUT", path, olga, { amount: 2_500, date })).status).toBe(200)
    const updated = await overview()
    expect(updated.total).toEqual({ plan: 185_000, paid: 12_500, forecast: 187_500 })
    expect((await deleteExpense(path, updated.unassignedExpenses.expenses[0].version)).status).toBe(
      204,
    )
    expect(await overview()).toMatchObject({
      categories: [{ forecast: 185_000 }],
      unassignedExpenses: { categoryId: otherCategoryId, paid: 0, expenses: [] },
      total: { plan: 185_000, paid: 10_000, forecast: 185_000 },
    })
  })

  it("isolates event expenses by organization and by cost-item assignment", async () => {
    const body = { amount: 1_250, date: "2026-11-20" }
    const created = await send("POST", unassigned(), olga, body)
    const { id } = (await created.json()) as { id: string }
    const attached = await record(body)
    const ownPath = `${unassigned()}/${id}`
    const foreignPath = `${unassigned(foreignEventId)}/${id}`

    expect((await send("POST", unassigned(), ondrej, body)).status).toBe(403)
    expect((await send("POST", unassigned(foreignEventId), olga, body)).status).toBe(403)
    expect((await send("GET", items(), ondrej)).status).toBe(403)
    const foreignOverview = await send("GET", items(foreignEventId), ondrej)
    expect(foreignOverview.status).toBe(200)
    expect(await foreignOverview.json()).toMatchObject({ unassignedExpenses: { expenses: [] } })

    for (const [path, cookie] of [
      [ownPath, ondrej],
      [foreignPath, ondrej],
      [`${expenses()}/${id}`, olga],
      [`${unassigned()}/${attached.id}`, olga],
    ]) {
      expect((await send("PUT", path, cookie, body)).status).toBe(403)
      expect((await send("DELETE", path, cookie)).status).toBe(403)
    }
    const withCategory = await send("POST", unassigned(), olga, {
      ...body,
      categoryId: otherCategoryId,
    })
    expect(withCategory.status).toBe(400)
    expect(await code(withCategory)).toBe("VALIDATION_FAILED")
    expect((await overview()).unassignedExpenses.expenses).toHaveLength(1)
    expect((await listed()).expenses).toHaveLength(1)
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
    expect(item.expenses).toEqual([
      {
        id,
        version: expect.stringMatching(/\S/),
        amount: 90_000,
        date: "2026-11-28",
        description: null,
        receipts: [],
      },
    ])
    expect((await overview()).total).toEqual({ plan: 185_000, paid: 90_000, forecast: 185_000 })
  })

  it("deletes an expense and recounts the totals", async () => {
    const { id } = await record({ amount: 186_000 })
    const path = `${expenses()}/${id}`
    const version = await expenseVersion(id)
    const missing = await send("DELETE", path, olga)
    expect(missing.status).toBe(400)
    expect(await code(missing)).toBe("VALIDATION_FAILED")
    expect((await deleteExpense(path, version)).status).toBe(204)

    expect(await listed()).toMatchObject({ paid: 0, forecast: 180_000, expenses: [] })
    expect((await send("DELETE", path, olga)).status).toBe(403)
  })

  it("deletes an item together with its expenses and recounts the totals (D-285)", async () => {
    const first = await record({ amount: 30_000 })
    await record({ amount: 30_000 })
    await record({ amount: 30_000 })
    const other = await record({ amount: 700 }, bus)
    await prisma.expenseReceipt.create({
      data: {
        expenseId: first.id,
        position: 0,
        fileName: "receipt.pdf",
        contentType: "application/pdf",
        data: Buffer.from("x"),
      },
    })
    expect((await overview()).total).toMatchObject({ paid: 90_700 })

    expect((await send("DELETE", `${items()}/${venue}${confirmed(3, 90_000)}`, olga)).status).toBe(
      204,
    )

    expect(await prisma.costItem.count({ where: { id: venue } })).toBe(0)
    expect(await prisma.expense.count({ where: { costItemId: venue } })).toBe(0)
    expect(await prisma.expenseReceipt.count()).toBe(0)
    expect(await listed(bus)).toMatchObject({ paid: 700, expenses: [{ id: other.id }] })
    expect((await overview()).total).toEqual({ plan: 5_000, paid: 700, forecast: 5_000 })
  })

  it("deletes an item without expenses as before", async () => {
    expect((await send("DELETE", `${items()}/${bus}${confirmed(0, 0)}`, olga)).status).toBe(204)
    expect(await prisma.costItem.count()).toBe(1)
  })

  it("refuses to delete when the expenses are not what was confirmed and says what they are", async () => {
    await record({ amount: 30_000 })
    await record({ amount: 30_000 })
    await record({ amount: 30_000 })

    // The dialog showed an item without expenses, or fewer of them, or another total.
    for (const [count, total] of [
      [0, 0],
      [2, 60_000],
      [3, 80_000],
    ] as const) {
      const response = await send("DELETE", `${items()}/${venue}${confirmed(count, total)}`, olga)
      expect(response.status).toBe(409)
      expect(await response.json()).toMatchObject({
        code: "COST_ITEM_EXPENSES_CHANGED",
        params: { count: "3", total: "90000" },
      })
    }
    expect(await prisma.costItem.count({ where: { id: venue } })).toBe(1)
    expect(await prisma.expense.count({ where: { costItemId: venue } })).toBe(3)

    // Confirmed again with the current numbers, it goes.
    expect((await send("DELETE", `${items()}/${venue}${confirmed(3, 90_000)}`, olga)).status).toBe(
      204,
    )
    expect(await prisma.expense.count({ where: { costItemId: venue } })).toBe(0)
  })

  it("asks for the confirmation: without or with a broken one nothing is deleted", async () => {
    for (const query of [
      "",
      "?expenseCount=1",
      "?expenseCount=-1&expenseTotal=0",
      "?expenseCount=x&expenseTotal=0",
    ]) {
      expect((await send("DELETE", `${items()}/${bus}${query}`, olga)).status).toBe(400)
    }
    expect(await prisma.costItem.count()).toBe(2)
  })

  it("keeps an item with expenses of another organization or event untouched", async () => {
    const { id } = await record({ amount: 100 })
    const path = confirmed(1, 100)

    expect((await send("DELETE", `${items()}/${venue}${path}`, ondrej)).status).toBe(403)
    expect((await send("DELETE", `${items(foreignEventId)}/${venue}${path}`, olga)).status).toBe(
      403,
    )
    expect((await send("DELETE", `${items()}/${venue}${path}`)).status).toBe(401)

    expect(await prisma.costItem.count()).toBe(2)
    expect(await listed()).toMatchObject({ expenses: [{ id, amount: 100 }] })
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

  describe("closing an item (US-821, D-212)", () => {
    const close = (item = venue, cookie = olga, event = eventId) =>
      send("POST", `${items(event)}/${item}/close`, cookie)
    const reopen = (item = venue, cookie = olga, event = eventId) =>
      send("POST", `${items(event)}/${item}/reopen`, cookie)

    it("counts only what was paid after closing, shows the saving and counts 0 CZK", async () => {
      const item = await addItem("Autobus", 5000)
      await record({ amount: 4590 }, item)
      const before = (await overview()).total.forecast
      expect((await close(item)).status).toBe(200)
      expect(await listed(item)).toMatchObject({
        plan: 5000,
        paid: 4590,
        forecast: 4590,
        closed: true,
        saved: 410,
      })
      // The plan of 5 000 is replaced by the 4 590 paid.
      expect((await overview()).total.forecast).toBe(before - 410)

      const unused = await addItem("Zmrzlina", 800)
      await close(unused)
      expect(await listed(unused)).toMatchObject({ forecast: 0, closed: true, saved: 800 })
    })

    it("reopens an item and counts the higher of the plan and the payments again", async () => {
      const item = await addItem("Autobus", 5000)
      await record({ amount: 4590 }, item)
      await close(item)
      expect((await reopen(item)).status).toBe(200)
      expect(await listed(item)).toMatchObject({ forecast: 5000, closed: false, saved: 0 })
    })

    it("closing a closed item and reopening an open one change nothing", async () => {
      expect((await reopen()).status).toBe(200)
      expect((await close()).status).toBe(200)
      const closedAt = (await prisma.costItem.findUniqueOrThrow({ where: { id: venue } })).closedAt
      expect((await close()).status).toBe(200)
      expect((await prisma.costItem.findUniqueOrThrow({ where: { id: venue } })).closedAt).toEqual(
        closedAt,
      )
    })

    it("refuses to change or delete a closed item and its expenses until it is reopened", async () => {
      const { id } = await record({ amount: 1000 })
      await close()
      const body = { name: "Nový název", categoryId, calculation: "FIXED", amount: 1 }
      const refused = [
        await send("PUT", `${items()}/${venue}`, olga, body),
        await send("DELETE", `${items()}/${venue}${confirmed(1, 1000)}`, olga),
        await send("POST", expenses(), olga, { amount: 5 }),
        await send("PUT", `${expenses()}/${id}`, olga, { amount: 5, date: "2026-11-20" }),
        await send("DELETE", `${expenses()}/${id}`, olga),
      ]
      for (const response of refused) {
        expect(response.status).toBe(409)
        expect(await code(response)).toBe("COST_ITEM_CLOSED")
      }
      expect(await listed()).toMatchObject({ paid: 1000, expenses: [{ id, amount: 1000 }] })

      await reopen()
      expect((await send("PUT", `${items()}/${venue}`, olga, body)).status).toBe(200)
      expect(
        (await send("PUT", `${expenses()}/${id}`, olga, { amount: 5, date: "2026-11-20" })).status,
      ).toBe(200)
    })

    it("keeps the existing receipt readable and refuses receipt writes on a closed item", async () => {
      const created = await attach("POST", expenses(), Uint8Array.from(png), "original.png")
      expect(created.status).toBe(201)
      const { id } = (await created.json()) as { id: string }
      const edit = `${expenses()}/${id}`
      const photo = `${unassigned()}/${id}/receipt`
      expect((await close()).status).toBe(200)

      const refused = [
        await attach("POST", expenses(), Uint8Array.from(png), "new.png"),
        await attach("PUT", edit, Uint8Array.from(png), "replacement.png"),
        await attachBatch("PUT", edit, [{ name: "additional.png" }], {
          amount: 999,
          date: "2026-11-20",
          removeReceiptIds: [id],
        }),
        await send("PUT", edit, olga, { amount: 999, date: "2026-11-20", removeReceipt: true }),
      ]
      for (const response of refused) {
        expect(response.status).toBe(409)
        expect(await code(response)).toBe("COST_ITEM_CLOSED")
      }
      expect((await listed()).expenses).toEqual([
        {
          id,
          version: expect.stringMatching(/\S/),
          amount: 120,
          date: "2026-11-20",
          description: null,
          receipts: [{ id, fileName: "original.png", contentType: "image/png" }],
          receiptFileName: "original.png",
          receiptContentType: "image/png",
        },
      ])
      const received = await send("GET", photo, olga)
      expect(received.status).toBe(200)
      expect(Buffer.from(await received.arrayBuffer())).toEqual(png)
    })

    it("answers 403 for an unknown or foreign item and to another organization, 401 without a session", async () => {
      expect((await close("unknown")).status).toBe(403)
      expect((await reopen("unknown")).status).toBe(403)
      expect((await close(venue, ondrej)).status).toBe(403)
      expect((await reopen(venue, ondrej)).status).toBe(403)
      expect((await close(venue, olga, foreignEventId)).status).toBe(403)
      expect((await send("POST", `${items()}/${venue}/close`)).status).toBe(401)
      expect((await send("POST", `${items()}/${venue}/reopen`)).status).toBe(401)
      expect(await listed()).toMatchObject({ closed: false })
    })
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
