import { readdirSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { PrismaService } from "@/core/prisma/prisma.service"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

const CZECH = ["Prostory", "Doprava", "Strava", "Lidé", "Materiál a program", "Ostatní"]
const ENGLISH = ["Venue", "Transport", "Food", "Staff", "Program & Entertainment", "Other"]

type Category = {
  id: string
  defaultKey: string | null
  name: string
  position: number
  usedBy: { item: string; event: string } | null
}

const list = (eventId: string, cookie?: string, language = "cs"): Promise<Response> =>
  fetch(api(`/organizer/events/${eventId}/cost-categories`), {
    headers: { "Accept-Language": language, ...(cookie ? { Cookie: cookie } : {}) },
  })

const categoriesOf = async (
  eventId: string,
  cookie: string,
  language?: string,
): Promise<Category[]> => {
  const response = await list(eventId, cookie, language)
  expect(response.status).toBe(200)
  return (await response.json()) as Category[]
}

describe("cost categories (integration)", () => {
  let prisma: PrismaService
  let olga: string
  let ondrej: string

  const eventsOf = (email: string): Promise<{ id: string }[]> =>
    prisma.event.findMany({
      where: { organization: { members: { some: { user: { email } } } } },
      select: { id: true },
      orderBy: { createdAt: "asc" },
    })

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    olga = await signIn("organizator@example.com", "password1")
    ondrej = await signIn("organizator2@example.com", "password2")
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("returns the event's own categories in order", async () => {
    const [first, second] = await eventsOf("organizator@example.com")

    const categories = await categoriesOf(first.id, olga)
    expect(categories.map((category) => category.name)).toEqual(CZECH)
    expect(categories.map((category) => category.position)).toEqual([0, 1, 2, 3, 4, 5])
    expect((await categoriesOf(first.id, olga, "en")).map((category) => category.name)).toEqual(
      ENGLISH,
    )
    const siblings = await categoriesOf(second.id, olga)
    expect(siblings.map((category) => category.name)).toEqual(CZECH)
    expect(
      siblings.filter((sibling) => categories.some((category) => category.id === sibling.id)),
    ).toEqual([])
  })

  it("does not show them to another organization", async () => {
    const [olgas] = await eventsOf("organizator@example.com")
    const [ondrejs] = await eventsOf("organizator2@example.com")

    for (const eventId of [olgas.id, "unknown-event"]) {
      const response = await list(eventId, ondrej)
      expect(response.status).toBe(403)
      expect(await response.text()).not.toContain("Prostory")
    }
    const own = (await categoriesOf(ondrejs.id, ondrej)).map((category) => category.id)
    const foreign = (await categoriesOf(olgas.id, olga)).map((category) => category.id)
    expect(own).toHaveLength(6)
    expect(foreign.filter((id) => own.includes(id))).toEqual([])

    expect((await list(olgas.id)).status).toBe(401)
    const participant = await signIn("ucastnik@example.com", "password4")
    expect((await list(olgas.id, participant)).status).toBe(403)
  })

  describe("managing them (US-823)", () => {
    let events: { id: string }[]
    let eventId: string

    const send = (
      method: "POST" | "PUT" | "DELETE",
      path: string,
      cookie?: string,
      body?: unknown,
    ): Promise<Response> =>
      fetch(api(`/organizer/events/${path}`), {
        method,
        headers: {
          "Accept-Language": "cs",
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
          ...(cookie ? { Cookie: cookie } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    const add = (name: unknown, id = eventId, cookie = olga): Promise<Response> =>
      send("POST", `${id}/cost-categories`, cookie, { name })
    const rename = (categoryId: string, name: string, cookie = olga): Promise<Response> =>
      send("PUT", `${eventId}/cost-categories/${categoryId}`, cookie, { name })
    const remove = (categoryId: string, cookie = olga): Promise<Response> =>
      send("DELETE", `${eventId}/cost-categories/${categoryId}`, cookie)
    type Refusal = { code: string; params?: Record<string, string> }
    const refusal = async (response: Response, status: number): Promise<Refusal> => {
      expect(response.status).toBe(status)
      return (await response.json()) as Refusal
    }
    const idOf = async (name: string): Promise<string> =>
      (await categoriesOf(eventId, olga)).find((category) => category.name === name)!.id
    const names = async (language = "cs", id = eventId): Promise<string[]> =>
      (await categoriesOf(id, olga, language)).map((category) => category.name)

    beforeEach(async () => {
      await resetAndSeed(prisma)
      olga = await signIn("organizator@example.com", "password1")
      ondrej = await signIn("organizator2@example.com", "password2")
      events = await eventsOf("organizator@example.com")
      eventId = events[0].id
    })

    it("adds, renames and removes them for that event only", async () => {
      expect((await add("  Pojištění ")).status).toBe(201)
      expect((await rename(await idOf("Prostory"), "Chata")).status).toBe(200)
      expect((await remove(await idOf("Doprava"))).status).toBe(204)

      const expected = ["Chata", "Strava", "Lidé", "Materiál a program", "Pojištění", "Ostatní"]
      expect(await names()).toEqual(expected)
      expect(await names("cs", events[1].id)).toEqual(CZECH)
      // A name of its own is not translated, an unedited default one is.
      expect(await names("en")).toEqual([
        "Chata",
        "Food",
        "Staff",
        "Program & Entertainment",
        "Pojištění",
        "Other",
      ])
    })

    it("puts every new one before „Ostatní“, which stays last", async () => {
      await add("Pojištění")
      await add("Dárky")

      const categories = await categoriesOf(eventId, olga)
      expect(categories.map((category) => category.name)).toEqual([
        ...CZECH.slice(0, -1),
        "Pojištění",
        "Dárky",
        "Ostatní",
      ])
      const positions = categories.map((category) => category.position)
      expect(new Set(positions).size).toBe(positions.length)
      expect(positions).toEqual([...positions].sort((a, b) => a - b))
    })

    it("persists the order for this event only and handles retrying the same request", async () => {
      const categories = await categoriesOf(eventId, olga)
      const previous = categories.slice(0, -1).map(({ id }) => id)
      const [venue, transport, food, ...rest] = previous
      const ordered = [venue, food, transport, ...rest]
      const path = `${eventId}/cost-categories/order`

      for (let attempt = 0; attempt < 2; attempt++) {
        expect((await send("PUT", path, olga, { previous, ordered })).status).toBe(204)
      }
      expect(await names()).toEqual([CZECH[0], CZECH[2], CZECH[1], ...CZECH.slice(3)])
      expect(await names("cs", events[1].id)).toEqual(CZECH)

      expect((await add("Pojištění")).status).toBe(201)
      expect((await names()).slice(-2)).toEqual(["Pojištění", "Ostatní"])
      expect((await refusal(await send("PUT", path, olga, { previous, ordered }), 409)).code).toBe(
        "COST_CATEGORY_ORDER_CHANGED",
      )
    })

    it("rejects foreign, fixed and duplicate categories and only accepts one concurrent change", async () => {
      const categories = await categoriesOf(eventId, olga)
      const previous = categories.slice(0, -1).map(({ id }) => id)
      const foreign = (await categoriesOf(events[1].id, olga))[0].id
      const fixed = categories[categories.length - 1].id
      const path = `${eventId}/cost-categories/order`

      for (const order of [
        { previous, ordered: [foreign, ...previous.slice(1)] },
        { previous: [foreign, ...previous.slice(1)], ordered: previous },
      ]) {
        expect((await refusal(await send("PUT", path, olga, order), 403)).code).toBe("FORBIDDEN")
      }
      expect(
        (await send("PUT", path, olga, { previous, ordered: [fixed, ...previous.slice(1)] }))
          .status,
      ).toBe(409)
      expect(
        (await send("PUT", path, olga, { previous, ordered: [previous[1], ...previous.slice(1)] }))
          .status,
      ).toBe(400)
      const [first, second, ...rest] = previous
      const orders = [
        [second, first, ...rest],
        [...rest, first, second],
      ]
      expect((await send("PUT", path, ondrej, { previous, ordered: orders[0] })).status).toBe(403)

      const responses = await Promise.all(
        orders.map((ordered) => send("PUT", path, olga, { previous, ordered })),
      )
      expect(responses.map(({ status }) => status).sort()).toEqual([204, 409])
      expect((await categoriesOf(eventId, olga)).map(({ id }) => id)).toEqual([
        ...orders[responses.findIndex(({ status }) => status === 204)],
        fixed,
      ])
    })

    it("lets a default one follow the language again, or stay so when saved unchanged", async () => {
      const venue = await idOf("Prostory")

      expect((await rename(venue, "Prostory")).status).toBe(200)
      expect((await names("en"))[0]).toBe("Venue")
      await rename(venue, "Chata")
      await rename(venue, "Prostory")
      expect((await names("en"))[0]).toBe("Venue")
    })

    it("does not restore a default name whose other language another category took", async () => {
      const venue = await idOf("Prostory")
      expect((await rename(venue, "Chata")).status).toBe(200)
      expect((await add("Venue")).status).toBe(201)

      const restored = await rename(venue, "Prostory")

      expect((await refusal(restored, 409)).code).toBe("COST_CATEGORY_NAME_TAKEN")
      expect((await names("en")).filter((name) => name === "Venue")).toHaveLength(1)
      expect((await names())[0]).toBe("Chata")
    })

    it("refuses an empty, a too long and a taken name", async () => {
      for (const name of ["", "   ", undefined])
        expect((await refusal(await add(name), 400)).code).toBe("COST_CATEGORY_NAME_REQUIRED")
      expect((await add("x".repeat(201))).status).toBe(400)
      expect((await add("x".repeat(200))).status).toBe(201)
      for (const name of ["doprava", "Transport"]) {
        expect((await refusal(await add(name), 409)).code).toBe("COST_CATEGORY_NAME_TAKEN")
        const renamed = await rename(await idOf("Strava"), name)
        expect((await refusal(renamed, 409)).code).toBe("COST_CATEGORY_NAME_TAKEN")
      }
      expect(await names()).toHaveLength(7)
      // Another event and another organization may use the same name.
      expect((await add("x".repeat(200), events[1].id)).status).toBe(201)
      const [ondrejs] = await eventsOf("organizator2@example.com")
      expect((await add("x".repeat(200), ondrejs.id, ondrej)).status).toBe(201)
    })

    it("keeps one of two equal names added at once", async () => {
      const responses = await Promise.all([add("Dárky"), add("Dárky")])

      expect(responses.map((response) => response.status).sort()).toEqual([201, 409])
      expect((await names()).filter((name) => name === "Dárky")).toHaveLength(1)
    })

    it("never renames or removes „Ostatní“", async () => {
      const other = await idOf("Ostatní")

      for (const response of [await rename(other, "Různé"), await remove(other)])
        expect((await refusal(response, 409)).code).toBe("COST_CATEGORY_FIXED")
      expect(await names()).toEqual(CZECH)
    })

    it("keeps a category an item uses, and says which", async () => {
      const venue = await idOf("Prostory")
      const item = await send("POST", `${eventId}/cost-items`, olga, {
        name: "Pronájem areálu",
        categoryId: venue,
        calculation: "FIXED",
        amount: 1000,
      })
      expect(item.status).toBe(201)
      const { name: event } = await prisma.event.findUniqueOrThrow({ where: { id: eventId } })

      const usage = (await categoriesOf(eventId, olga)).map((category) => category.usedBy)
      expect(usage).toEqual([{ item: "Pronájem areálu", event }, null, null, null, null, null])
      const body = await refusal(await remove(venue), 409)
      expect(body.code).toBe("COST_CATEGORY_IN_USE")
      expect(body.params).toEqual({ category: "Prostory", item: "Pronájem areálu", event })
      expect(await names()).toEqual(CZECH)
      // Renaming a used one is fine.
      expect((await rename(venue, "Chata")).status).toBe(200)
      // The item holds nothing in another event.
      const sibling = (await categoriesOf(events[1].id, olga))[0].id
      expect(
        (await send("DELETE", `${events[1].id}/cost-categories/${sibling}`, olga)).status,
      ).toBe(204)
    })

    it("answers an item saved while its category is being removed", async () => {
      const venue = await idOf("Prostory")
      let save!: Promise<Response>
      await prisma.$transaction(async (tx) => {
        await tx.costCategory.delete({ where: { id: venue } })
        // The request still sees the category, then waits for this removal to commit.
        save = send("POST", `${eventId}/cost-items`, olga, {
          name: "Pronájem areálu",
          categoryId: venue,
          calculation: "FIXED",
          amount: 1000,
        })
        await new Promise((resolve) => setTimeout(resolve, 500))
      })
      const response = await save

      expect(response.status).toBe(409)
      expect(await response.json()).toMatchObject({ code: "COST_CATEGORY_REMOVED" })
    })

    it("answers a category added while its event is being deleted", async () => {
      let save!: Promise<Response>
      await prisma.$transaction(async (tx) => {
        await tx.event.delete({ where: { id: events[1].id } })
        // The request still sees the event, then waits for this removal to commit.
        save = add("Pojištění", events[1].id)
        await new Promise((resolve) => setTimeout(resolve, 500))
      })

      expect((await save).status).toBe(403)
    })

    it("does not change a category through another event of the organization", async () => {
      const venue = await idOf("Prostory")
      const path = `${events[1].id}/cost-categories/${venue}`

      expect((await send("PUT", path, olga, { name: "Chata" })).status).toBe(403)
      expect((await send("DELETE", path, olga)).status).toBe(403)
      expect(await names()).toEqual(CZECH)
    })

    it("lets nobody else change them", async () => {
      const venue = await idOf("Prostory")
      const participant = await signIn("ucastnik@example.com", "password4")
      const [ondrejs] = await eventsOf("organizator2@example.com")
      const change = (cookie: string | undefined, id: string): Promise<Response>[] => [
        send("PUT", `${id}/cost-categories/${venue}`, cookie, { name: "Cizí" }),
        send("DELETE", `${id}/cost-categories/${venue}`, cookie),
      ]
      const attempts = (cookie: string | undefined, id: string): Promise<Response>[] => [
        send("POST", `${id}/cost-categories`, cookie, { name: "Cizí" }),
        ...change(cookie, id),
      ]

      for (const response of await Promise.all(attempts(undefined, eventId)))
        expect(response.status).toBe(401)
      for (const response of await Promise.all([
        ...attempts(participant, eventId),
        ...attempts(ondrej, eventId),
        // Their own event with a category of Olga's organization.
        ...change(ondrej, ondrejs.id),
      ])) {
        expect(response.status).toBe(403)
        expect(await response.text()).not.toContain("Prostory")
      }
      expect(await names()).toEqual(CZECH)
    })
  })

  it("moves the categories of existing organizations to their events (D-280)", async () => {
    const migrations = resolve(__dirname, "../../../prisma/migrations")
    const sqlOf = (suffix: string): string => {
      const folder = readdirSync(migrations).find((name) => name.endsWith(suffix))!
      return readFileSync(join(migrations, folder, "migration.sql"), "utf8")
    }
    const rollback = new Error("rollback")

    const run = prisma.$transaction(async (tx) => {
      const sql = (query: string) => tx.$executeRawUnsafe(query)
      // The tables as they were before, in a schema of their own that the rollback removes.
      await sql(`CREATE SCHEMA before_migration`)
      await sql(`SET LOCAL search_path TO before_migration`)
      await sql(`CREATE TABLE organization (id text PRIMARY KEY)`)
      await sql(`CREATE TABLE event (id text PRIMARY KEY, "organizationId" text NOT NULL)`)
      await sql(`INSERT INTO organization VALUES ('org')`)
      // Creates the old table and gives the organization its six default categories.
      await sql(sqlOf("_cost_categories"))
      await sql(`CREATE TABLE cost_item (id text PRIMARY KEY, "eventId" text NOT NULL,
        "categoryId" text NOT NULL REFERENCES cost_category(id))`)
      await sql(`INSERT INTO event VALUES ('first', 'org'), ('second', 'org')`)
      // The organization renamed one default category, removed another and added two of its own.
      await sql(`UPDATE cost_category SET name = 'Chata' WHERE "defaultKey" = 'VENUE'`)
      await sql(`DELETE FROM cost_category WHERE "defaultKey" = 'TRANSPORT'`)
      await sql(`UPDATE cost_category SET position = 8 WHERE "defaultKey" = 'OTHER'`)
      await sql(`INSERT INTO cost_category (id, "organizationId", name, position)
        VALUES ('used', 'org', 'Propagace', 6), ('unused', 'org', 'Dárky', 7)`)
      await sql(`INSERT INTO cost_item
        SELECT 'rent', 'first', id FROM cost_category WHERE "defaultKey" = 'VENUE'`)
      await sql(`INSERT INTO cost_item VALUES ('flyers', 'first', 'used')`)
      await sql(`INSERT INTO cost_item
        SELECT 'insurance', 'second', id FROM cost_category WHERE "defaultKey" = 'OTHER'`)

      await sql(sqlOf("_cost_categories_per_event"))

      const categories = await tx.$queryRawUnsafe<{ eventId: string; labels: string[] }[]>(
        `SELECT "eventId", array_agg(COALESCE(name, "defaultKey"::text) ORDER BY position) AS labels
         FROM cost_category GROUP BY "eventId" ORDER BY "eventId"`,
      )
      const defaults = ["VENUE", "TRANSPORT", "FOOD", "STAFF", "MATERIALS_AND_PROGRAMME"]
      expect(categories).toEqual([
        { eventId: "first", labels: [...defaults, "Propagace", "OTHER"] },
        { eventId: "second", labels: [...defaults, "OTHER"] },
      ])
      // Every item stays in its category, now the one of its own event.
      const items = await tx.$queryRawUnsafe(
        `SELECT i.id, COALESCE(c.name, c."defaultKey"::text) AS label,
           c."eventId" = i."eventId" AS own
         FROM cost_item i JOIN cost_category c ON c.id = i."categoryId" ORDER BY i.id`,
      )
      expect(items).toEqual([
        { id: "flyers", label: "Propagace", own: true },
        { id: "insurance", label: "OTHER", own: true },
        { id: "rent", label: "VENUE", own: true },
      ])
      throw rollback
    })

    await expect(run).rejects.toBe(rollback)
  })

  it("gives a newly created event its own copy of the defaults", async () => {
    // An organizer without an organization, as right after sign-up.
    await prisma.organizationMember.deleteMany({
      where: { user: { email: "organizator2@example.com" } },
    })
    const send = (method: string, path: string, body: unknown): Promise<Response> =>
      fetch(api(path), {
        method,
        headers: {
          "Content-Type": "application/json",
          Origin: process.env.FRONTEND_URL ?? "http://localhost:3050",
          Cookie: ondrej,
        },
        body: JSON.stringify(body),
      })

    const created = await send("POST", "/organizer/organizations", { name: "Nový spolek" })
    expect(created.status).toBe(201)
    const { id } = (await created.json()) as { id: string }
    const profile = await send("PUT", `/organizer/organizations/${id}/profile`, {
      contactEmail: "info@novy-spolek.example",
      bankAccount: "2900123456/2010",
    })
    expect(profile.status).toBe(200)
    const event = await send("POST", "/organizer/events", {
      name: "První akce",
      modules: { payments: true, documentsLogistics: true, economics: true },
    })
    expect(event.status).toBe(201)

    const categories = await categoriesOf(((await event.json()) as { id: string }).id, ondrej)
    expect(categories.map((category) => category.name)).toEqual(CZECH)
  })
})
