import { PrismaService } from "@/core/prisma/prisma.service"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

type TermBody = {
  id: string
  name: string | null
  startsOn: string
  endsOn: string
  priceCzk: number
  capacity: number
  confirmedCount: number
  waitlistedCount: number
  cancelledAt: string | null
  cancelReason: string | null
}

describe("organizer terms (integration)", () => {
  let prisma: PrismaService
  let cookieA: string
  let cookieB: string
  let eventId: string

  const send = (cookie: string | null, method: string, path: string, body?: object) =>
    fetch(api(path), {
      method,
      headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
  const termsPath = (id = eventId) => `/organizer/events/${id}/terms`
  const list = async (cookie = cookieA) =>
    (await (await send(cookie, "GET", termsPath())).json()) as TermBody[]

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    cookieA = await signIn("organizator@example.com", "password1")
    cookieB = await signIn("organizator2@example.com", "password2")
    const created = await send(cookieA, "POST", "/organizer/events", { name: "Termíny" })
    eventId = ((await created.json()) as { id: string }).id
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("needs an organizer session", async () => {
    expect((await send(null, "GET", termsPath())).status).toBe(401)
    const participant = await signIn("ucastnik@example.com", "password4")
    expect((await send(participant, "GET", termsPath())).status).toBe(403)
  })

  it("adds terms and lists them sorted by start date", async () => {
    const august = await send(cookieA, "POST", termsPath(), {
      name: "Srpnový turnus",
      startsOn: "2027-08-02",
      endsOn: "2027-08-08",
      priceCzk: 7400,
    })
    expect(august.status).toBe(201)
    await send(cookieA, "POST", termsPath(), {
      name: "Letní turnus 1",
      startsOn: "2027-07-12",
      endsOn: "2027-07-18",
      priceCzk: 6900,
    })

    const terms = await list()
    expect(terms.map((term) => term.name)).toEqual(["Letní turnus 1", "Srpnový turnus"])
    expect(terms[0]).toMatchObject({ priceCzk: 6900, capacity: 0, confirmedCount: 0 })
  })

  it("rejects an end before the start", async () => {
    const response = await send(cookieA, "POST", termsPath(), {
      name: "Špatně",
      startsOn: "2027-08-09",
      endsOn: "2027-08-08",
      priceCzk: 100,
    })
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ code: "TERM_END_BEFORE_START" })
  })

  it("rejects a negative price", async () => {
    const base = { startsOn: "2027-08-01", endsOn: "2027-08-02" }
    const negative = await send(cookieA, "POST", termsPath(), { ...base, name: "X", priceCzk: -1 })
    expect(negative.status).toBe(400)
  })

  it("accepts a price of 0 for a free term", async () => {
    const [first] = await list()
    const { id, priceCzk, name, startsOn, endsOn } = first
    const path = `${termsPath()}/${id}`
    const free = await send(cookieA, "PATCH", path, { name, startsOn, endsOn, priceCzk: 0 })
    expect(free.status).toBe(200)
    expect((await list()).find((term) => term.id === id)?.priceCzk).toBe(0)
    await send(cookieA, "PATCH", path, { name, startsOn, endsOn, priceCzk })
  })

  it("requires a whole-CZK price on create and on edit", async () => {
    const base = { name: "X", startsOn: "2027-08-01", endsOn: "2027-08-02" }
    expect((await send(cookieA, "POST", termsPath(), base)).status).toBe(400)
    expect((await send(cookieA, "POST", termsPath(), { ...base, priceCzk: 99.5 })).status).toBe(400)
    expect((await send(cookieA, "POST", termsPath(), { ...base, priceCzk: "100" })).status).toBe(
      400,
    )
    const [first] = await list()
    const edit = await send(cookieA, "PATCH", `${termsPath()}/${first.id}`, base)
    expect(edit.status).toBe(400)
    expect((await list()).find((term) => term.id === first.id)?.priceCzk).toBe(first.priceCzk)
  })

  it("edits a term", async () => {
    const [first] = await list()
    const response = await send(cookieA, "PATCH", `${termsPath()}/${first.id}`, {
      name: "Letní turnus 1b",
      startsOn: "2027-07-13",
      endsOn: "2027-07-19",
      priceCzk: 7000,
    })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      name: "Letní turnus 1b",
      startsOn: "2027-07-13",
      priceCzk: 7000,
    })
  })

  it("counts beds of the term's own rooms as its capacity", async () => {
    const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } })
    const [first, second] = await list()
    await prisma.room.create({
      data: {
        organizationId: event.organizationId,
        termId: first.id,
        name: "A",
        capacity: 6,
        gender: "FEMALE",
      },
    })
    await prisma.room.create({
      data: {
        organizationId: event.organizationId,
        termId: first.id,
        name: "B",
        capacity: 4,
        gender: "MALE",
      },
    })
    const terms = await list()
    expect(terms.find((term) => term.id === first.id)?.capacity).toBe(10)
    // Rooms belong to one term: the other term has no capacity.
    expect(terms.find((term) => term.id === second.id)?.capacity).toBe(0)
  })

  it("cancels a term, keeps it listed last and out of the public form", async () => {
    const [first, second] = await list()
    // The public form is open only while every offered term has a room and the mode is chosen.
    await send(cookieA, "PATCH", `/organizer/events/${eventId}/evaluation-mode`, {
      evaluationMode: "AUTOMATIC",
    })
    await prisma.room.create({
      data: {
        organizationId: (await prisma.event.findUniqueOrThrow({ where: { id: eventId } }))
          .organizationId,
        termId: second.id,
        name: "S",
        capacity: 2,
        gender: "FEMALE",
      },
    })
    const response = await send(cookieA, "POST", `${termsPath()}/${first.id}/cancel`, {
      reason: "Areál není k dispozici",
    })
    expect(response.status).toBe(201)

    const terms = await list()
    expect(terms.map((term) => term.id)).toEqual([second.id, first.id])
    expect(terms[1]).toMatchObject({ cancelReason: "Areál není k dispozici" })
    expect(terms[1].cancelledAt).not.toBeNull()

    const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } })
    const overview = await send(cookieA, "GET", `/organizer/events/${eventId}`)
    expect(await overview.json()).toMatchObject({ termCount: 1 })
    expect(
      (await send(cookieA, "POST", `/organizer/events/${eventId}/registration-launch`)).status,
    ).toBe(200)
    const publicPage = (await (await fetch(api(`/public/events/${event.publicToken}`))).json()) as {
      terms: { id: string }[]
    }
    expect(publicPage.terms.map((term) => term.id)).toEqual([second.id])
  })

  it("does not edit or cancel a cancelled term again", async () => {
    const cancelled = (await list()).find((term) => term.cancelledAt)!
    const body = { name: "X", startsOn: "2027-08-01", endsOn: "2027-08-02", priceCzk: 1 }
    const edit = await send(cookieA, "PATCH", `${termsPath()}/${cancelled.id}`, body)
    expect(edit.status).toBe(409)
    expect(await edit.json()).toMatchObject({ code: "TERM_CANCELLED" })
    const again = await send(cookieA, "POST", `${termsPath()}/${cancelled.id}/cancel`, {
      reason: "x",
    })
    expect(again.status).toBe(409)
  })

  it("refuses a cancellation reason that is too long (the reason itself is optional)", async () => {
    const [active] = await list()
    const response = await send(cookieA, "POST", `${termsPath()}/${active.id}/cancel`, {
      reason: "x".repeat(2001),
    })
    expect(response.status).toBe(400)
  })

  it("keeps organizations apart", async () => {
    const [term] = await list()
    const body = { name: "Cizí", startsOn: "2027-08-01", endsOn: "2027-08-02", priceCzk: 1 }
    expect((await send(cookieB, "GET", termsPath())).status).toBe(403)
    expect((await send(cookieB, "POST", termsPath(), body)).status).toBe(403)
    expect((await send(cookieB, "PATCH", `${termsPath()}/${term.id}`, body)).status).toBe(403)
    expect(
      (await send(cookieB, "POST", `${termsPath()}/${term.id}/cancel`, { reason: "x" })).status,
    ).toBe(403)
  })

  it("answers 403 for a term of another event of the same organization", async () => {
    const other = (await (
      await send(cookieA, "POST", "/organizer/events", { name: "Druhá" })
    ).json()) as {
      id: string
    }
    const [term] = await list()
    const body = { name: "X", startsOn: "2027-08-01", endsOn: "2027-08-02", priceCzk: 1 }
    const response = await send(cookieA, "PATCH", `${termsPath(other.id)}/${term.id}`, body)
    expect(response.status).toBe(403)
  })

  describe("series, duplication and bulk prices (#735)", () => {
    const input = { startsOn: "2027-07-12", endsOn: "2027-07-18", priceCzk: 4200 }
    let batchEventId: string
    let organizationId: string
    const path = () => termsPath(batchEventId)
    const series = (terms: unknown[]) => send(cookieA, "POST", `${path()}/series`, { terms })
    const priced = (termIds: string[], priceCzk: number) =>
      send(cookieA, "PATCH", `${path()}/bulk-price`, { termIds, priceCzk })

    beforeAll(async () => {
      const response = await send(cookieA, "POST", "/organizer/events", {
        name: "Hromadné termíny",
      })
      const event = (await response.json()) as { id: string; organizationId: string }
      batchEventId = event.id
      organizationId = event.organizationId
    })

    it("validates the whole series before creating any terms and permits overlapping dates", async () => {
      expect((await series([])).status).toBe(400)
      expect((await series(Array.from({ length: 101 }, () => input))).status).toBe(400)
      expect(
        (await series([input, { startsOn: input.startsOn, endsOn: input.endsOn }])).status,
      ).toBe(400)
      expect(
        (await series([input, { endsOn: input.endsOn, priceCzk: input.priceCzk }])).status,
      ).toBe(400)
      expect((await series([input, { ...input, endsOn: "2027-07-11" }])).status).toBe(400)
      expect(await prisma.term.count({ where: { eventId: batchEventId } })).toBe(0)
      const [batch, single] = await Promise.all([
        series(Array.from({ length: 100 }, () => input)),
        send(cookieA, "POST", path(), { ...input, name: "single" }),
      ])
      expect(batch.status).toBe(204)
      expect(single.status).toBe(201)
      const saved = await prisma.term.findMany({
        where: { eventId: batchEventId },
        orderBy: { number: "asc" },
      })
      expect(saved.map((term) => term.number)).toEqual(
        Array.from({ length: 101 }, (_, index) => index + 1),
      )
      expect(saved.filter((term) => term.name === null)).toHaveLength(100)
    })

    it("copies the room mode and rooms with optional extra beds and no activity", async () => {
      const sourceEvent = await prisma.event.findUniqueOrThrow({
        where: { publicToken: "demo-rodinny-vikend-2027" },
        include: { terms: { include: { rooms: true } } },
      })
      const [source] = sourceEvent.terms
      expect(source.roomMode).toBe("SHARED")
      expect(await prisma.applicationTerm.count({ where: { termId: source.id } })).toBeGreaterThan(
        0,
      )
      source.rooms[0] = await prisma.room.update({
        where: { id: source.rooms[0].id },
        data: { extraBeds: 3 },
      })
      await prisma.transport.create({
        data: { termId: source.id, organizationId: source.organizationId, kind: "OWN", name: "" },
      })
      await prisma.programBlock.create({
        data: {
          termId: source.id,
          organizationId: source.organizationId,
          date: source.startsOn,
          startTime: "10:00",
          endTime: "11:00",
          name: "Program",
        },
      })
      const path = `${termsPath(sourceEvent.id)}/${source.id}/duplicate`
      const values = { ...input, name: " Rodinný kemp " }
      expect((await send(cookieB, "POST", path, values)).status).toBe(403)

      for (const includeExtraBeds of [undefined, true]) {
        const response = await send(cookieA, "POST", path, { ...values, includeExtraBeds })
        expect(response.status).toBe(201)
        const copy = (await response.json()) as TermBody
        expect(copy).toMatchObject({
          ...input,
          name: "Rodinný kemp",
          roomMode: source.roomMode,
          confirmedCount: 0,
        })
        const copiedTerm = await prisma.term.findUniqueOrThrow({
          where: { id: copy.id },
          include: { rooms: true, applicationTerms: true, programBlocks: true, transports: true },
        })
        expect(copiedTerm.rooms).toHaveLength(source.rooms.length)
        for (const room of source.rooms) {
          expect(copiedTerm.rooms).toContainEqual(
            expect.objectContaining({
              name: room.name,
              capacity: room.capacity,
              gender: room.gender,
              individual: room.individual,
              extraBeds: includeExtraBeds ? room.extraBeds : 0,
            }),
          )
        }
        expect(copiedTerm.applicationTerms).toHaveLength(0)
        expect(copiedTerm.programBlocks).toHaveLength(0)
        expect(copiedTerm.transports).toHaveLength(0)
        expect(copiedTerm.roomsPublishedAt).toBeNull()
      }
    })

    it("copies the rooms in the order they were created", async () => {
      const term = (await (await send(cookieA, "POST", path(), input)).json()) as TermBody
      // Inserted in another order than created, so an unordered read gives a different result.
      for (const [name, day] of [
        ["A", "02"],
        ["B", "03"],
        ["C", "01"],
      ]) {
        const createdAt = new Date(`2027-01-${day}`)
        await prisma.room.create({
          data: { termId: term.id, organizationId, name: name!, capacity: 2, createdAt },
        })
      }

      const copy = (await (
        await send(cookieA, "POST", `${path()}/${term.id}/duplicate`, input)
      ).json()) as TermBody
      const rooms = await prisma.room.findMany({
        where: { termId: copy.id },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      })
      expect(rooms.map((room) => room.name)).toEqual(["C", "A", "B"])
    })

    it("changes terms with applications while preserving application prices and rejects a mixed selection atomically", async () => {
      const event = await prisma.event.findUniqueOrThrow({
        where: { publicToken: "demo-letni-kemp-2027" },
        include: { terms: true },
      })
      const activeIds = event.terms.map((term) => term.id)
      expect(activeIds).toHaveLength(2)
      const appTerms = () =>
        prisma.applicationTerm.findMany({
          where: { termId: { in: activeIds }, status: { in: ["CONFIRMED", "WAITLISTED"] } },
          select: { id: true, priceCzk: true },
          orderBy: { id: "asc" },
        })
      const snapshots = await appTerms()
      expect(snapshots.length).toBeGreaterThan(0)
      const apiPath = `${termsPath(event.id)}/bulk-price`
      expect(
        (await send(cookieB, "PATCH", apiPath, { termIds: activeIds, priceCzk: 2100 })).status,
      ).toBe(403)
      expect((await priced(activeIds, 2100)).status).toBe(403)
      expect(
        (await send(cookieA, "PATCH", apiPath, { termIds: activeIds, priceCzk: 0 })).status,
      ).toBe(204)
      expect(await appTerms()).toEqual(snapshots)
      expect(await prisma.term.count({ where: { id: { in: activeIds }, priceCzk: 0 } })).toBe(2)

      const cancelled = await prisma.term.create({
        data: {
          eventId: event.id,
          organizationId,
          number: 99,
          startsOn: new Date(input.startsOn),
          endsOn: new Date(input.endsOn),
          cancelledAt: new Date(),
          priceCzk: 3500,
        },
      })
      expect(
        (
          await send(cookieA, "PATCH", apiPath, {
            termIds: [...activeIds, cancelled.id],
            priceCzk: 4200,
          })
        ).status,
      ).toBe(409)
      expect(await prisma.term.count({ where: { id: { in: activeIds }, priceCzk: 0 } })).toBe(2)
    })
  })

  describe("term number (US-137)", () => {
    let numberedEventId: string
    const body = (name: string) => ({
      name,
      startsOn: "2027-09-01",
      endsOn: "2027-09-02",
      priceCzk: 100,
    })
    const numbers = async (): Promise<Record<string, number>> =>
      Object.fromEntries(
        (await prisma.term.findMany({ where: { eventId: numberedEventId } })).map((term) => [
          term.name,
          term.number,
        ]),
      )

    beforeAll(async () => {
      const created = await send(cookieA, "POST", "/organizer/events", { name: "Čísla" })
      numberedEventId = ((await created.json()) as { id: string }).id
    })

    it("numbers terms 1, 2, 3 within the event, also when created concurrently", async () => {
      await send(cookieA, "POST", termsPath(numberedEventId), body("první"))
      const responses = await Promise.all(
        ["b", "c", "d", "e"].map((name) =>
          send(cookieA, "POST", termsPath(numberedEventId), body(name)),
        ),
      )
      expect(responses.map((r) => r.status)).toEqual([201, 201, 201, 201])
      const values = Object.values(await numbers()).sort()
      expect(values).toEqual([1, 2, 3, 4, 5])
    })

    it("keeps the number after an edit and a cancellation, and never reuses it", async () => {
      const before = await numbers()
      const term = await prisma.term.findFirstOrThrow({
        where: { eventId: numberedEventId, number: 5 },
      })
      const path = `${termsPath(numberedEventId)}/${term.id}`
      expect((await send(cookieA, "PATCH", path, body("přejmenovaný"))).status).toBe(200)
      expect(
        (await send(cookieA, "POST", `${path}/cancel`, { reason: "Zrušeno" })).status,
      ).toBeLessThan(300)
      const after = await prisma.term.findUniqueOrThrow({ where: { id: term.id } })
      expect(after.number).toBe(5)
      expect(before).not.toHaveProperty("přejmenovaný")

      await send(cookieA, "POST", termsPath(numberedEventId), body("šestý"))
      expect((await numbers())["šestý"]).toBe(6)
    })

    it("numbers every event on its own", async () => {
      const other = await prisma.term.findMany({ where: { eventId } })
      expect(other.map((term) => term.number).sort()).toEqual(other.map((_, index) => index + 1))
    })

    it("refuses the 1000th term with TERM_LIMIT_REACHED", async () => {
      const event = await prisma.event.findUniqueOrThrow({ where: { id: numberedEventId } })
      const existing = await prisma.term.count({ where: { eventId: numberedEventId } })
      await prisma.term.createMany({
        data: Array.from({ length: 999 - existing }, (_, index) => ({
          organizationId: event.organizationId,
          eventId: numberedEventId,
          number: existing + index + 1,
          name: `fill ${index}`,
          startsOn: new Date("2027-10-01"),
          endsOn: new Date("2027-10-02"),
          priceCzk: 1,
        })),
      })
      const response = await send(cookieA, "POST", termsPath(numberedEventId), body("1000."))
      expect(response.status).toBe(409)
      expect(await response.json()).toMatchObject({ code: "TERM_LIMIT_REACHED" })
      expect(await prisma.term.count({ where: { eventId: numberedEventId } })).toBe(999)
    })
  })
  describe("optional name (D-053)", () => {
    let optionalEventId: string
    const dates = { startsOn: "2027-09-01", endsOn: "2027-09-07", priceCzk: 3000 }
    const termsOf = async () =>
      (await (await send(cookieA, "GET", termsPath(optionalEventId))).json()) as TermBody[]

    beforeAll(async () => {
      const created = await send(cookieA, "POST", "/organizer/events", { name: "Bez názvů" })
      optionalEventId = ((await created.json()) as { id: string }).id
    })

    it("creates a term without a name", async () => {
      const response = await send(cookieA, "POST", termsPath(optionalEventId), dates)
      expect(response.status).toBe(201)
      expect(await response.json()).toMatchObject({ name: null, startsOn: "2027-09-01" })
    })

    it("stores a blank name as no name, not as an empty string", async () => {
      const response = await send(cookieA, "POST", termsPath(optionalEventId), {
        ...dates,
        startsOn: "2027-09-10",
        endsOn: "2027-09-12",
        name: "   ",
      })
      expect(response.status).toBe(201)
      const { id } = (await response.json()) as TermBody
      const row = await prisma.term.findUniqueOrThrow({ where: { id } })
      expect(row.name).toBeNull()
    })

    it("edits a term without a name and adds a name to it", async () => {
      const [first] = await termsOf()
      const path = `${termsPath(optionalEventId)}/${first.id}`
      const edited = await send(cookieA, "PATCH", path, { ...dates, priceCzk: 3500 })
      expect(edited.status).toBe(200)
      expect(await edited.json()).toMatchObject({ name: null, priceCzk: 3500 })

      const named = await send(cookieA, "PATCH", path, { ...dates, name: " První " })
      expect(await named.json()).toMatchObject({ name: "První" })
    })

    it("removes the name of an existing term, the rest stays", async () => {
      const [first] = await termsOf()
      expect(first.name).toBe("První")
      const response = await send(cookieA, "PATCH", `${termsPath(optionalEventId)}/${first.id}`, {
        ...dates,
        name: "",
      })
      expect(response.status).toBe(200)
      expect(await response.json()).toMatchObject({
        id: first.id,
        name: null,
        startsOn: dates.startsOn,
        priceCzk: dates.priceCzk,
      })
    })

    it("keeps a named term as it is when another term is edited", async () => {
      const named = await send(cookieA, "POST", termsPath(optionalEventId), {
        ...dates,
        startsOn: "2027-10-01",
        endsOn: "2027-10-03",
        name: "Podzim",
      })
      const { id } = (await named.json()) as TermBody
      const [first] = await termsOf()
      await send(cookieA, "PATCH", `${termsPath(optionalEventId)}/${first.id}`, { ...dates })
      expect((await termsOf()).find((term) => term.id === id)?.name).toBe("Podzim")
    })

    it("sorts by date whatever the names are", async () => {
      const terms = await termsOf()
      expect(terms.map((term) => term.startsOn)).toEqual(
        [...terms.map((term) => term.startsOn)].sort(),
      )
    })
  })

  it("allows a term of at most one calendar year on create and edit, with any start (D-297)", async () => {
    // Its own event, so the terms of the other tests stay as they are.
    const created = await send(cookieA, "POST", "/organizer/events", { name: "Délka termínu" })
    const ownEvent = ((await created.json()) as { id: string }).id
    const add = (startsOn: string, endsOn: string): Promise<Response> =>
      send(cookieA, "POST", termsPath(ownEvent), { name: null, startsOn, endsOn, priceCzk: 100 })

    const tooLong = await add("2027-07-01", "2028-07-02")
    expect(tooLong.status).toBe(400)
    expect(await tooLong.json()).toMatchObject({ statusCode: 400, code: "TERM_TOO_LONG" })

    const exactYear = await add("2027-07-01", "2028-07-01")
    expect(exactYear.status).toBe(201)
    const { id } = (await exactYear.json()) as TermBody
    // The start is not limited: neither in the past nor far in the future.
    expect((await add("1990-05-01", "1990-05-10")).status).toBe(201)
    expect((await add("2999-01-01", "2999-12-31")).status).toBe(201)

    const edit = await send(cookieA, "PATCH", `${termsPath(ownEvent)}/${id}`, {
      name: null,
      startsOn: "2027-07-01",
      endsOn: "2028-07-02",
      priceCzk: 100,
    })
    expect(edit.status).toBe(400)
    expect(await edit.json()).toMatchObject({ code: "TERM_TOO_LONG" })
    const stored = await prisma.term.findUniqueOrThrow({ where: { id } })
    expect(stored.endsOn.toISOString().slice(0, 10)).toBe("2028-07-01")
  })
})
