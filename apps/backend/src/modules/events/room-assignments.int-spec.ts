import { randomUUID } from "node:crypto"
import { PrismaService } from "@/core/prisma/prisma.service"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

type Status = "CONFIRMED" | "TO_EVALUATE" | "WAITLISTED"
type Listing = {
  rooms: {
    id: string
    name: string
    isLocked: boolean
    participants: { applicationTermId: string; birthYear: number }[]
  }[]
  unassigned: {
    applicationTermId: string
    lastName: string
    birthYear: number
    alsoInTerms: { termId: string; rooms: { name: string; beds: number; freeBeds: number }[] }[]
  }[]
}

describe("room assignments (integration)", () => {
  let prisma: PrismaService
  let cookie: string
  let participantCookie: string
  let foreignCookie: string
  let organizationId: string
  let eventId: string
  let term1: string
  let term2: string
  let term3: string
  const rooms: Record<string, string> = {}
  let counter = 0

  const base = (term = term1): string =>
    `/organizer/events/${eventId}/terms/${term}/room-assignments`
  const call = (
    path: string,
    method = "GET",
    body?: unknown,
    session = cookie,
  ): Promise<Response> =>
    fetch(api(path), {
      method,
      headers: { Cookie: session, "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  const assign = (
    applicationTermId: string,
    roomId: string,
    alsoTermIds?: string[],
    term = term1,
    confirmExtraBed?: boolean,
  ): Promise<Response> =>
    call(`${base(term)}/${applicationTermId}`, "PUT", { roomId, alsoTermIds, confirmExtraBed })
  const list = async (term = term1): Promise<Listing> =>
    (await call(base(term))).json() as Promise<Listing>
  const roomOf = async (applicationTermId: string): Promise<string | undefined> =>
    (await prisma.roomAssignment.findUnique({ where: { applicationTermId } }))?.roomId

  /** An application with one row per term; returns the ids of those rows by term. */
  const makeApplication = async (
    lastName: string,
    terms: { termId: string; status: Status }[],
  ): Promise<{ applicationId: string; rows: Record<string, string> }> => {
    counter += 1
    const application = await prisma.application.create({
      data: {
        organizationId,
        eventId,
        accessToken: randomUUID(),
        firstName: "Test",
        lastName,
        birthDate: new Date("2010-01-01"),
        gender: "FEMALE",
        email: `us35-${counter}@example.com`,
        consentAt: new Date(),
        terms: {
          create: terms.map(({ termId, status }) => ({
            organizationId,
            termId,
            status,
            priceCzk: 1000,
          })),
        },
      },
      include: { terms: true },
    })
    return {
      applicationId: application.id,
      rows: Object.fromEntries(application.terms.map((row) => [row.termId, row.id])),
    }
  }
  const makeRoom = async (termId: string, name: string, capacity: number): Promise<string> =>
    (
      await prisma.room.create({
        data: { organizationId, termId, name, capacity, gender: "FEMALE" },
      })
    ).id

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    cookie = await signIn("organizator@example.com", "password1")
    participantCookie = await signIn("ucastnik@example.com", "password4")
    foreignCookie = await signIn("organizator2@example.com", "password2")
    const member = await prisma.organizationMember.findFirstOrThrow({
      where: { user: { email: "organizator@example.com" } },
    })
    organizationId = member.organizationId
    const event = await prisma.event.create({
      data: { organizationId, name: "US-35", publicToken: `us35-${randomUUID()}` },
    })
    eventId = event.id
    const makeTerm = async (number: number, startsOn: string): Promise<string> =>
      (
        await prisma.term.create({
          data: {
            organizationId,
            eventId,
            number,
            name: `T${number}`,
            startsOn: new Date(startsOn),
            endsOn: new Date(startsOn),
            priceCzk: 1000,
          },
        })
      ).id
    term1 = await makeTerm(1, "2027-07-01")
    term2 = await makeTerm(2, "2027-07-08")
    term3 = await makeTerm(3, "2027-07-15")
    rooms.a1 = await makeRoom(term1, "Pokoj A", 2)
    rooms.b1 = await makeRoom(term1, "Pokoj B", 3)
    rooms.a2 = await makeRoom(term2, "Pokoj A", 2)
    rooms.only1 = await makeRoom(term1, "Jen první", 2)
  })
  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("keeps an occupied room and allows deletion after the participant is moved out", async () => {
    const id = await makeRoom(term1, "Delete after moving", 1)
    const path = `/organizer/events/${eventId}/terms/${term1}/rooms/${id}`
    const { rows } = await makeApplication("Occupant", [{ termId: term1, status: "CONFIRMED" }])
    expect((await assign(rows[term1], id)).status).toBe(204)
    expect((await call(path, "DELETE", undefined, foreignCookie)).status).toBe(403)
    const blocked = await call(path, "DELETE")
    expect(blocked.status).toBe(409)
    expect(await blocked.json()).toMatchObject({ code: "ROOM_HAS_ASSIGNMENTS" })
    expect(await roomOf(rows[term1])).toBe(id)
    expect((await call(`${base()}/${rows[term1]}`, "DELETE")).status).toBe(204)
    expect((await call(path, "DELETE")).status).toBe(204)
  })

  it("bulk deletes the selected empty rooms and reports newly occupied or locked rooms", async () => {
    const path = `/organizer/events/${eventId}/terms/${term1}/rooms/bulk-delete`
    const empty = await makeRoom(term1, "Empty to delete", 3)
    const occupied = await makeRoom(term1, "Occupied in the meantime", 4)
    const locked = await makeRoom(term1, "Locked in the meantime", 4)
    const otherTerm = await makeRoom(term2, "Room in another term", 2)
    await prisma.room.update({ where: { id: empty }, data: { extraBeds: 2 } })
    const body = {
      roomIds: [empty, empty, occupied, locked],
      confirmedLockedRoomIds: [],
    }
    expect((await call(path, "POST", body, "")).status).toBe(401)
    expect((await call(path, "POST", body, participantCookie)).status).toBe(403)
    expect((await call(path, "POST", body, foreignCookie)).status).toBe(403)
    expect((await call(path, "POST", { ...body, roomIds: [] })).status).toBe(400)
    expect((await call(path, "POST", { ...body, roomIds: [empty, otherTerm] })).status).toBe(403)
    expect(await prisma.room.findUnique({ where: { id: empty } })).not.toBeNull()

    const { rows } = await makeApplication("Assigned between preview and deletion", [
      { termId: term1, status: "CONFIRMED" },
    ])
    expect((await assign(rows[term1], occupied)).status).toBe(204)
    const lockPath = `/organizer/events/${eventId}/terms/${term1}/rooms/${locked}/lock`
    expect((await call(lockPath, "PUT", { isLocked: true })).status).toBe(204)
    const result = await call(path, "POST", body)
    expect(result.status).toBe(200)
    expect(await result.json()).toEqual({
      deletedCount: 1,
      deletedBeds: 5,
      skipped: [
        { id: occupied, name: "Occupied in the meantime", reason: "OCCUPIED" },
        { id: locked, name: "Locked in the meantime", reason: "LOCKED" },
      ],
    })
    expect(await roomOf(rows[term1])).toBe(occupied)
    expect(await prisma.room.findUnique({ where: { id: otherTerm } })).not.toBeNull()
    expect(await prisma.room.findUnique({ where: { id: empty } })).toBeNull()

    expect(
      (await call(path, "POST", { roomIds: [empty], confirmedLockedRoomIds: [] })).status,
    ).toBe(403)
    const retry = await call(path, "POST", {
      roomIds: [locked],
      confirmedLockedRoomIds: [locked],
    })
    expect(retry.status).toBe(200)
    expect(await retry.json()).toEqual({ deletedCount: 1, deletedBeds: 4, skipped: [] })
    expect(await prisma.room.findUnique({ where: { id: locked } })).toBeNull()
    expect((await call(`${base()}/${rows[term1]}`, "DELETE")).status).toBe(204)
    await prisma.room.deleteMany({ where: { id: { in: [occupied, otherTerm] } } })
  })

  it("protects every endpoint by session, role and organization", async () => {
    const { rows } = await makeApplication("Auth", [{ termId: term1, status: "CONFIRMED" }])
    const id = rows[term1]
    for (const session of ["", participantCookie]) {
      expect((await call(base(), "GET", undefined, session)).status).toBe(session ? 403 : 401)
    }
    expect((await call(base(), "GET", undefined, foreignCookie)).status).toBe(403)
    expect((await assign(id, rooms.a1, undefined, term1)).status).toBe(204)
    const response = await call(`${base()}/${id}`, "PUT", { roomId: rooms.a1 }, foreignCookie)
    expect(response.status).toBe(403)
    expect((await call(`${base()}/${id}`, "DELETE", undefined, foreignCookie)).status).toBe(403)
    expect((await call(`${base()}/${id}`, "DELETE")).status).toBe(204)
  })

  it("lists confirmed and to-evaluate applications as unassigned, not the waitlisted ones", async () => {
    const confirmed = await makeApplication("Potvrzena", [{ termId: term1, status: "CONFIRMED" }])
    const toEvaluate = await makeApplication("Vyhodnoceni", [
      { termId: term1, status: "TO_EVALUATE" },
    ])
    const waitlisted = await makeApplication("Nahradnik", [{ termId: term1, status: "WAITLISTED" }])
    const { unassigned } = await list()
    const ids = unassigned.map((row) => row.applicationTermId)
    expect(ids).toContain(confirmed.rows[term1])
    expect(ids).toContain(toEvaluate.rows[term1])
    expect(ids).not.toContain(waitlisted.rows[term1])
    const response = await assign(waitlisted.rows[term1], rooms.b1)
    expect(response.status).toBe(409)
    expect(((await response.json()) as { code: string }).code).toBe(
      "ROOM_ASSIGNMENT_STATUS_INVALID",
    )
  })

  it("gives the birth year, never the full birth date, of assigned and unassigned people (US-36)", async () => {
    const assigned = await makeApplication("Rok přiřazený", [
      { termId: term1, status: "CONFIRMED" },
    ])
    const waiting = await makeApplication("Rok nepřiřazený", [
      { termId: term1, status: "CONFIRMED" },
    ])
    expect((await assign(assigned.rows[term1], rooms.b1)).status).toBe(204)
    const body = await list()
    const inRoom = body.rooms
      .flatMap((room) => room.participants)
      .find((person) => person.applicationTermId === assigned.rows[term1])
    const without = body.unassigned.find((row) => row.applicationTermId === waiting.rows[term1])
    expect(inRoom?.birthYear).toBe(2010)
    expect(without?.birthYear).toBe(2010)
    expect(JSON.stringify(body)).not.toContain("2010-01-01")
    await call(`${base()}/${assigned.rows[term1]}`, "DELETE")
  })

  it("assigns, moves and unassigns, and never overfills a room", async () => {
    const [x, y, z] = await Promise.all(
      ["X", "Y", "Z"].map((name) =>
        makeApplication(`Lůžko ${name}`, [{ termId: term1, status: "CONFIRMED" }]),
      ),
    )
    expect((await assign(x.rows[term1], rooms.a1)).status).toBe(204)
    expect((await assign(y.rows[term1], rooms.a1)).status).toBe(204)
    const full = await assign(z.rows[term1], rooms.a1)
    expect(full.status).toBe(409)
    expect(((await full.json()) as { code: string }).code).toBe("ROOM_FULL")
    // staying in the full room they already are in is fine
    expect((await assign(x.rows[term1], rooms.a1)).status).toBe(204)
    // an extra bed (US-80) is a bed
    await prisma.room.update({ where: { id: rooms.a1 }, data: { extraBeds: 1 } })
    expect((await assign(z.rows[term1], rooms.a1)).status).toBe(204)
    await prisma.room.update({ where: { id: rooms.a1 }, data: { extraBeds: 0 } })

    // move
    expect((await assign(z.rows[term1], rooms.b1)).status).toBe(204)
    expect(await roomOf(z.rows[term1])).toBe(rooms.b1)
    const moved = await list()
    expect(moved.rooms.find((room) => room.id === rooms.a1)?.participants).toHaveLength(2)
    // unassign: back among the unassigned
    expect((await call(`${base()}/${z.rows[term1]}`, "DELETE")).status).toBe(204)
    expect(await roomOf(z.rows[term1])).toBeUndefined()
    expect((await list()).unassigned.map((row) => row.applicationTermId)).toContain(z.rows[term1])
    for (const row of [x, y]) await call(`${base()}/${row.rows[term1]}`, "DELETE")
  })

  it("rejects a room of another term and an application of another term", async () => {
    const { rows } = await makeApplication("Cizí pokoj", [{ termId: term1, status: "CONFIRMED" }])
    const wrongRoom = await assign(rows[term1], rooms.a2)
    expect(wrongRoom.status).toBe(409)
    expect(((await wrongRoom.json()) as { code: string }).code).toBe("ROOM_NOT_IN_TERM")
    expect((await assign(rows[term1], rooms.a2, undefined, term2)).status).toBe(403)
  })

  it("assigns to the same-named room of the other term in one step (AC3)", async () => {
    const { rows } = await makeApplication("Dva termíny", [
      { termId: term1, status: "CONFIRMED" },
      { termId: term2, status: "TO_EVALUATE" },
    ])
    const entry = (await list()).unassigned.find((row) => row.applicationTermId === rows[term1])
    expect(entry?.alsoInTerms.map((other) => other.termId)).toEqual([term2])
    expect(entry?.alsoInTerms[0].rooms.map((room) => room.name)).toContain("Pokoj A")
    expect(entry?.alsoInTerms[0].rooms.find((room) => room.name === "Pokoj A")?.beds).toBe(2)

    expect((await assign(rows[term1], rooms.a1, [term2])).status).toBe(204)
    expect(await roomOf(rows[term1])).toBe(rooms.a1)
    expect(await roomOf(rows[term2])).toBe(rooms.a2)
    for (const [term, id] of Object.entries(rows)) await call(`${base(term)}/${id}`, "DELETE")
  })

  it("places nobody when the other term cannot take them (AC3 all or nothing)", async () => {
    const full = await makeApplication("Obsazeno", [{ termId: term2, status: "CONFIRMED" }])
    const filler = await makeApplication("Druhé lůžko", [{ termId: term2, status: "CONFIRMED" }])
    await prisma.roomAssignment.createMany({
      data: [full, filler].map(({ rows }) => ({
        organizationId,
        applicationTermId: rows[term2],
        roomId: rooms.a2,
      })),
    })
    const { rows } = await makeApplication("Vrácení", [
      { termId: term1, status: "CONFIRMED" },
      { termId: term2, status: "CONFIRMED" },
    ])
    const rejected = await assign(rows[term1], rooms.a1, [term2])
    expect(rejected.status).toBe(409)
    expect(((await rejected.json()) as { code: string }).code).toBe("ROOM_FULL")
    expect(await roomOf(rows[term1])).toBeUndefined()

    const missing = await assign(rows[term1], rooms.only1, [term2])
    expect(missing.status).toBe(409)
    expect(((await missing.json()) as { code: string }).code).toBe(
      "ROOM_ASSIGNMENT_NO_MATCHING_ROOM",
    )
    expect(await roomOf(rows[term1])).toBeUndefined()
    await prisma.roomAssignment.deleteMany({ where: { roomId: rooms.a2 } })
  })

  it("lets only one of two simultaneous requests take the last bed", async () => {
    const lastRoom = await makeRoom(term1, "Poslední lůžko", 1)
    const [p, q] = await Promise.all(
      ["P", "Q"].map((name) =>
        makeApplication(`Souběh ${name}`, [{ termId: term1, status: "CONFIRMED" }]),
      ),
    )
    const results = await Promise.all([
      assign(p.rows[term1], lastRoom),
      assign(q.rows[term1], lastRoom),
    ])
    expect(results.map((response) => response.status).sort()).toEqual([204, 409])
    expect(await prisma.roomAssignment.count({ where: { roomId: lastRoom } })).toBe(1)
  })

  describe("a full room takes one more person as a confirmed extra bed (US-37, D-112)", () => {
    const extraBedsOf = async (roomId: string): Promise<number> =>
      (await prisma.room.findUniqueOrThrow({ where: { id: roomId } })).extraBeds

    it("answers 409 without the confirmation and adds an extra bed with it", async () => {
      const room = await makeRoom(term1, "Přeplněný", 1)
      const [p, q] = await Promise.all(
        ["P", "Q"].map((name) =>
          makeApplication(`Přistýlka ${name}`, [{ termId: term1, status: "CONFIRMED" }]),
        ),
      )
      expect((await assign(p.rows[term1], room)).status).toBe(204)
      expect((await assign(q.rows[term1], room)).status).toBe(409)
      expect(await extraBedsOf(room)).toBe(0)

      expect((await assign(q.rows[term1], room, undefined, term1, true)).status).toBe(204)
      expect(await extraBedsOf(room)).toBe(1)
      expect(await roomOf(q.rows[term1])).toBe(room)
      // a room with a free bed gets no extra bed from the confirmation
      const free = await makeRoom(term1, "Volný", 2)
      const another = await makeApplication("Přesun", [{ termId: term1, status: "CONFIRMED" }])
      expect((await assign(another.rows[term1], free, undefined, term1, true)).status).toBe(204)
      expect(await extraBedsOf(free)).toBe(0)
      // moving into a full room works the same way
      expect((await assign(another.rows[term1], room, undefined, term1, true)).status).toBe(204)
      expect(await extraBedsOf(room)).toBe(2)
    })

    it("does not evaluate the term: a waitlisted person stays waitlisted (D-108)", async () => {
      const room = await makeRoom(term1, "Náhradník", 1)
      const waiting = await makeApplication("Náhradník", [{ termId: term1, status: "WAITLISTED" }])
      const [p, q] = await Promise.all(
        ["P", "Q"].map((name) =>
          makeApplication(`D108 ${name}`, [{ termId: term1, status: "CONFIRMED" }]),
        ),
      )
      expect((await assign(p.rows[term1], room)).status).toBe(204)
      expect((await assign(q.rows[term1], room, undefined, term1, true)).status).toBe(204)
      const row = await prisma.applicationTerm.findUniqueOrThrow({
        where: { id: waiting.rows[term1] },
      })
      expect(row.status).toBe("WAITLISTED")
    })

    it("adds an extra bed in every term of an all-or-nothing assignment (AC3)", async () => {
      const room1 = await makeRoom(term1, "Dvojí přeplnění", 1)
      const room2 = await makeRoom(term2, "Dvojí přeplnění", 1)
      const holders = await Promise.all([
        makeApplication("Drží 1", [{ termId: term1, status: "CONFIRMED" }]),
        makeApplication("Drží 2", [{ termId: term2, status: "CONFIRMED" }]),
      ])
      await prisma.roomAssignment.createMany({
        data: [
          { organizationId, applicationTermId: holders[0].rows[term1], roomId: room1 },
          { organizationId, applicationTermId: holders[1].rows[term2], roomId: room2 },
        ],
      })
      const { rows } = await makeApplication("Dva plné", [
        { termId: term1, status: "CONFIRMED" },
        { termId: term2, status: "CONFIRMED" },
      ])
      expect((await assign(rows[term1], room1, [term2], term1, true)).status).toBe(204)
      expect(await extraBedsOf(room1)).toBe(1)
      expect(await extraBedsOf(room2)).toBe(1)
      expect(await roomOf(rows[term2])).toBe(room2)

      // all or nothing: when the other term has no room of that name nothing changes, not even the extra bed
      const lone = await makeRoom(term1, "Jen v prvním", 1)
      const filler = await makeApplication("Plní", [{ termId: term1, status: "CONFIRMED" }])
      await prisma.roomAssignment.create({
        data: { organizationId, applicationTermId: filler.rows[term1], roomId: lone },
      })
      const other = await makeApplication("Vrácení", [
        { termId: term1, status: "CONFIRMED" },
        { termId: term2, status: "CONFIRMED" },
      ])
      const rejected = await assign(other.rows[term1], lone, [term2], term1, true)
      expect(rejected.status).toBe(409)
      expect(await extraBedsOf(lone)).toBe(0)
      expect(await roomOf(other.rows[term1])).toBeUndefined()
    })

    it("adds the extra bed only in the terms where the room is full, elsewhere it just assigns (#540)", async () => {
      const room1 = await makeRoom(term1, "Plný jen tady", 1)
      const room2 = await makeRoom(term2, "Plný jen tady", 2)
      const holder = await makeApplication("Drží jen první", [
        { termId: term1, status: "CONFIRMED" },
      ])
      await prisma.roomAssignment.create({
        data: { organizationId, applicationTermId: holder.rows[term1], roomId: room1 },
      })
      const { rows } = await makeApplication("Plný v jednom", [
        { termId: term1, status: "CONFIRMED" },
        { termId: term2, status: "TO_EVALUATE" },
      ])
      expect((await assign(rows[term1], room1, [term2], term1, true)).status).toBe(204)
      expect(await extraBedsOf(room1)).toBe(1)
      expect(await extraBedsOf(room2)).toBe(0)
      expect(await roomOf(rows[term1])).toBe(room1)
      expect(await roomOf(rows[term2])).toBe(room2)
    })

    it("leaves out a term that is not in alsoTermIds: no extra bed and no assignment there (#540)", async () => {
      const room1 = await makeRoom(term1, "Jeden termín vynechán", 1)
      const room2 = await makeRoom(term2, "Jeden termín vynechán", 1)
      const holders = await Promise.all([
        makeApplication("Vynechán 1", [{ termId: term1, status: "CONFIRMED" }]),
        makeApplication("Vynechán 2", [{ termId: term2, status: "CONFIRMED" }]),
      ])
      await prisma.roomAssignment.createMany({
        data: [
          { organizationId, applicationTermId: holders[0].rows[term1], roomId: room1 },
          { organizationId, applicationTermId: holders[1].rows[term2], roomId: room2 },
        ],
      })
      const { rows } = await makeApplication("Odškrtnutý termín", [
        { termId: term1, status: "CONFIRMED" },
        { termId: term2, status: "CONFIRMED" },
      ])
      expect((await assign(rows[term1], room1, [], term1, true)).status).toBe(204)
      expect(await extraBedsOf(room1)).toBe(1)
      expect(await extraBedsOf(room2)).toBe(0)
      expect(await roomOf(rows[term2])).toBeUndefined()
    })

    it("saves nothing when one term fails, not even the extra bed of this term (#540)", async () => {
      const room1 = await makeRoom(term1, "Chyba v druhém", 1)
      const room2 = await makeRoom(term2, "Chyba v druhém", 2)
      const holder = await makeApplication("Drží chybu", [{ termId: term1, status: "CONFIRMED" }])
      await prisma.roomAssignment.create({
        data: { organizationId, applicationTermId: holder.rows[term1], roomId: room1 },
      })
      // a waitlisted application cannot be placed in a room, so the second term rejects it
      const { rows } = await makeApplication("Náhradník v druhém", [
        { termId: term1, status: "CONFIRMED" },
        { termId: term2, status: "WAITLISTED" },
      ])
      const rejected = await assign(rows[term1], room1, [term2], term1, true)
      expect(rejected.status).toBe(409)
      expect(((await rejected.json()) as { code: string }).code).toBe(
        "ROOM_ASSIGNMENT_STATUS_INVALID",
      )
      expect(await extraBedsOf(room1)).toBe(0)
      expect(await extraBedsOf(room2)).toBe(0)
      expect(await roomOf(rows[term1])).toBeUndefined()
      expect(await roomOf(rows[term2])).toBeUndefined()
    })

    it("lists the warnings of the term for organizers (AC1, AC2, AC3)", async () => {
      const lonely = await prisma.term.create({
        data: {
          organizationId,
          eventId,
          number: 9,
          name: "T9",
          startsOn: new Date("2027-08-01"),
          endsOn: new Date("2027-08-01"),
          priceCzk: 1000,
        },
      })
      const t = lonely.id
      type Warned = {
        warnings: { kind: string; roomId: string | null; applicationTermId: string | null }[]
        summary: { violations: number; confirmedWithoutBed: number }
      }
      const warned = async (): Promise<Warned> => (await list(t)) as unknown as Warned
      const makeMale = async (name: string, status: Status) => {
        const application = await makeApplication(name, [{ termId: t, status }])
        await prisma.application.update({
          where: { id: application.applicationId },
          data: { gender: "MALE" },
        })
        return application.rows[t]
      }
      const women = await makeRoom(t, "Dámský", 2)
      const [m1, m2, m3] = await Promise.all(
        ["M1", "M2", "M3"].map((name) => makeMale(name, "CONFIRMED")),
      )
      const toEvaluate = await makeMale("K vyhodnocení", "TO_EVALUATE")

      // nobody assigned yet: no warnings at all
      expect((await warned()).warnings).toEqual([])
      // the first assignment: a man in a women's room, and two confirmed men without a bed
      expect((await assign(m1, women, undefined, t)).status).toBe(204)
      const afterFirst = await warned()
      expect(afterFirst.warnings.map((warning) => warning.kind).sort()).toEqual([
        "CONFIRMED_WITHOUT_BED",
        "CONFIRMED_WITHOUT_BED",
        "MIXED_GENDER",
      ])
      expect(afterFirst.summary).toMatchObject({ violations: 1, confirmedWithoutBed: 2 })
      expect(afterFirst.warnings.map((warning) => warning.applicationTermId)).not.toContain(
        toEvaluate,
      )
      // over capacity needs the confirmation, then the room is a bed bigger and nothing is overcrowded
      expect((await assign(m2, women, undefined, t)).status).toBe(204)
      expect((await assign(m3, women, undefined, t)).status).toBe(409)
      expect((await assign(m3, women, undefined, t, true)).status).toBe(204)
      const afterAll = await warned()
      expect(afterAll.warnings.map((warning) => warning.kind)).toEqual(["MIXED_GENDER"])
      // taking the extra bed away makes the room overcrowded (D-138)
      await prisma.room.update({ where: { id: women }, data: { extraBeds: 0 } })
      expect((await warned()).warnings.map((warning) => warning.kind).sort()).toEqual([
        "MIXED_GENDER",
        "OVERCROWDED",
      ])
      // a participant sees none of it
      expect((await call(base(t), "GET", undefined, participantCookie)).status).toBe(403)
    })

    it("does not count a person with a request for individual accommodation as mixed gender (US-38)", async () => {
      const term = await prisma.term.create({
        data: {
          organizationId,
          eventId,
          number: 11,
          name: "T11",
          startsOn: new Date("2027-09-01"),
          endsOn: new Date("2027-09-01"),
          priceCzk: 1000,
        },
      })
      const t = term.id
      type Warned = {
        warnings: { kind: string; roomId: string | null }[]
        rooms: {
          id: string
          participants: { applicationTermId: string; individualAccommodation: boolean }[]
        }[]
        unassigned: { applicationTermId: string; individualAccommodation: boolean }[]
      }
      const warned = async (): Promise<Warned> => (await list(t)) as unknown as Warned
      const makeMale = async (name: string, individual: boolean) => {
        const application = await makeApplication(name, [{ termId: t, status: "CONFIRMED" }])
        await prisma.application.update({
          where: { id: application.applicationId },
          data: { gender: "MALE", individualAccommodation: individual },
        })
        return application.rows[t]
      }
      const women = await makeRoom(t, "Dámský", 3)
      const [partner, other] = await Promise.all([
        makeMale("Partner", true),
        makeMale("Cizí", false),
      ])

      expect(
        (await warned()).unassigned.find((row) => row.applicationTermId === partner),
      ).toMatchObject({
        individualAccommodation: true,
      })
      expect((await assign(partner, women, undefined, t)).status).toBe(204)
      const afterPartner = await warned()
      expect(afterPartner.warnings.filter((warning) => warning.kind === "MIXED_GENDER")).toEqual([])
      expect(afterPartner.rooms.find((room) => room.id === women)?.participants).toMatchObject([
        { applicationTermId: partner, individualAccommodation: true },
      ])
      // a man without the request in the same women's room is still a warning
      expect((await assign(other, women, undefined, t)).status).toBe(204)
      expect((await warned()).warnings.map((warning) => warning.kind)).toContain("MIXED_GENDER")
    })

    it("confirms a warning knowingly, keeps it muted, forgets it when it no longer holds", async () => {
      const t = (
        await prisma.term.create({
          data: {
            organizationId,
            eventId,
            number: 10,
            name: "T10",
            startsOn: new Date("2027-09-01"),
            endsOn: new Date("2027-09-01"),
            priceCzk: 1000,
          },
        })
      ).id
      type Listed = {
        warnings: {
          kind: string
          roomId: string | null
          acknowledged: boolean
          note: string | null
          acknowledgedBy: string | null
        }[]
        summary: { violations: number; acknowledged: number; confirmedWithoutBed: number }
      }
      const listed = async (): Promise<Listed> => (await list(t)) as unknown as Listed
      const acknowledge = (body: unknown, session = cookie): Promise<Response> =>
        call(
          `/organizer/events/${eventId}/terms/${t}/room-warnings/acknowledgements`,
          "POST",
          body,
          session,
        )
      const tight = await makeRoom(t, "Těsný", 1)
      const [a, b] = await Promise.all(
        ["A", "B"].map((name) =>
          makeApplication(`Potvrzení ${name}`, [{ termId: t, status: "CONFIRMED" }]),
        ),
      )
      expect((await assign(a.rows[t], tight, undefined, t)).status).toBe(204)
      expect((await assign(b.rows[t], tight, undefined, t, true)).status).toBe(204)
      // taking the extra bed away overfills the room
      await prisma.room.update({ where: { id: tight }, data: { extraBeds: 0 } })
      expect((await listed()).summary).toMatchObject({ violations: 1, acknowledged: 0 })

      // nothing to confirm: a mixed-gender warning does not hold in a room of the same gender
      const missing = await acknowledge({ kind: "MIXED_GENDER", roomId: tight, note: "x" })
      expect(missing.status).toBe(409)
      expect(((await missing.json()) as { code: string }).code).toBe("ROOM_WARNING_NOT_FOUND")
      // a foreign organization and a participant get 403
      expect(
        (await acknowledge({ kind: "OVERCROWDED", roomId: tight, note: "x" }, foreignCookie))
          .status,
      ).toBe(403)
      expect(
        (await acknowledge({ kind: "OVERCROWDED", roomId: tight }, participantCookie)).status,
      ).toBe(403)

      const ok = await acknowledge({
        kind: "OVERCROWDED",
        roomId: tight,
        note: "  Rodina s dítětem  ",
      })
      expect(ok.status).toBe(204)
      const after = await listed()
      expect(after.summary).toMatchObject({ violations: 0, acknowledged: 1 })
      expect(after.warnings[0]).toMatchObject({
        acknowledged: true,
        note: "Rodina s dítětem",
        acknowledgedBy: expect.any(String),
      })

      // the situation changes: the room is not overcrowded any more, the confirmation is forgotten
      expect((await call(`${base(t)}/${b.rows[t]}`, "DELETE")).status).toBe(204)
      expect(await prisma.roomWarningAcknowledgement.count({ where: { termId: t } })).toBe(0)
      // and when it is overcrowded again it is a new, unconfirmed warning
      expect((await assign(b.rows[t], tight, undefined, t, true)).status).toBe(204)
      await prisma.room.update({ where: { id: tight }, data: { extraBeds: 0 } })
      expect((await listed()).summary).toMatchObject({ violations: 1, acknowledged: 0 })
    })
  })

  describe("releases the bed when the application leaves confirmed / to evaluate", () => {
    it("on a status change", async () => {
      const waitlisted = await makeApplication("Do náhradníků", [
        { termId: term1, status: "TO_EVALUATE" },
      ])
      const cancelled = await makeApplication("Zrušená", [{ termId: term1, status: "CONFIRMED" }])
      await assign(waitlisted.rows[term1], rooms.b1)
      await assign(cancelled.rows[term1], rooms.b1)
      const patch = (applicationId: string, status: string): Promise<Response> =>
        call(`/organizer/applications/${applicationId}/terms/${term1}/status`, "PATCH", { status })
      expect((await patch(waitlisted.applicationId, "WAITLISTED")).status).toBe(204)
      expect((await patch(cancelled.applicationId, "CANCELLED")).status).toBe(204)
      expect(await roomOf(waitlisted.rows[term1])).toBeUndefined()
      expect(await roomOf(cancelled.rows[term1])).toBeUndefined()
    })

    it("when the organizer moves the application to another term", async () => {
      const { applicationId, rows } = await makeApplication("Změna termínu", [
        { termId: term1, status: "CONFIRMED" },
        { termId: term2, status: "CONFIRMED" },
      ])
      await assign(rows[term1], rooms.b1)
      await assign(rows[term2], rooms.a2, undefined, term2)
      const response = await call(`/organizer/applications/${applicationId}/terms`, "PUT", {
        termIds: [term2],
      })
      expect(response.status).toBe(200)
      expect(await roomOf(rows[term1])).toBeUndefined()
      expect(await roomOf(rows[term2])).toBe(rooms.a2)
      await call(`${base(term2)}/${rows[term2]}`, "DELETE", undefined)
    })

    it("when the term is cancelled", async () => {
      const room = await makeRoom(term3, "Pokoj A", 2)
      const { rows } = await makeApplication("Zrušený termín", [
        { termId: term3, status: "CONFIRMED" },
      ])
      expect((await assign(rows[term3], room, undefined, term3)).status).toBe(204)
      const cancel = await call(`/organizer/events/${eventId}/terms/${term3}/cancel`, "POST", {
        reason: "Test",
      })
      expect(cancel.status).toBe(201)
      expect(await roomOf(rows[term3])).toBeUndefined()
      expect((await assign(rows[term3], room, undefined, term3)).status).toBe(409)
    })
  })
  it("locks an assignment for the organization and keeps its lock on a confirmed move", async () => {
    const originalRoom = await makeRoom(term1, "Lock original", 2)
    const targetRoom = await makeRoom(term1, "Lock destination", 2)
    const { rows } = await makeApplication("Sheltered", [{ termId: term1, status: "CONFIRMED" }])
    const applicationTermId = rows[term1]
    const path = `${base()}/${applicationTermId}`
    const assignment = () => prisma.roomAssignment.findUnique({ where: { applicationTermId } })
    const lockUrl = `${path}/lock`
    const lock = { roomId: originalRoom, isLocked: true }
    expect((await assign(applicationTermId, originalRoom)).status).toBe(204)
    expect((await call(lockUrl, "PUT", lock, participantCookie)).status).toBe(403)
    expect((await call(lockUrl, "PUT", lock, foreignCookie)).status).toBe(403)
    expect((await call(lockUrl, "PUT", lock)).status).toBe(204)
    expect(await assignment()).toMatchObject(lock)

    const unrelated = await prisma.user.findUniqueOrThrow({
      where: { email: "organizator2@example.com" },
    })
    const membership = await prisma.organizationMember.create({
      data: { organizationId, userId: unrelated.id },
    })
    try {
      expect((await call(lockUrl, "PUT", { ...lock, isLocked: false }, foreignCookie)).status).toBe(
        204,
      )
      expect(await assignment()).toMatchObject({ roomId: originalRoom, isLocked: false })
      expect((await call(lockUrl, "PUT", lock, foreignCookie)).status).toBe(204)
    } finally {
      await prisma.organizationMember.delete({ where: { id: membership.id } })
    }

    expect((await call(path, "PUT", { roomId: targetRoom })).status).toBe(409)
    expect(await assignment()).toMatchObject(lock)
    expect((await call(path, "PUT", { roomId: targetRoom, confirmLocked: true })).status).toBe(204)
    expect(await assignment()).toMatchObject({ roomId: targetRoom, isLocked: true })
    expect((await call(path, "DELETE")).status).toBe(409)
    expect((await call(`${path}?confirmLocked=1`, "DELETE")).status).toBe(400)
    expect(
      (await call(`${path}?confirmLocked=false`, "DELETE", { confirmLocked: true })).status,
    ).toBe(409)
    expect(await assignment()).toMatchObject({ roomId: targetRoom, isLocked: true })
    expect((await call(`${path}?confirmLocked=true`, "DELETE")).status).toBe(204)
    expect(await assignment()).toBeNull()

    // Old clients may still send confirmation in the DELETE body.
    expect((await assign(applicationTermId, originalRoom)).status).toBe(204)
    expect((await call(lockUrl, "PUT", lock)).status).toBe(204)
    expect((await call(path, "DELETE", { confirmLocked: true })).status).toBe(204)
    expect(await assignment()).toBeNull()
  })
  it("locks a room, confirms manual changes and only deletes it once empty", async () => {
    const source = await makeRoom(term1, "Room lock source", 2)
    const destination = await makeRoom(term1, "Room lock destination", 2)
    const roomUrl = (id: string, term = term1) =>
      `/organizer/events/${eventId}/terms/${term}/rooms/${id}`
    const { rows } = await makeApplication("Room Lock", [{ termId: term1, status: "CONFIRMED" }])
    const applicationTermId = rows[term1]
    const path = `${base()}/${applicationTermId}`
    const roomLock = { isLocked: true }
    const sourceLockUrl = `${roomUrl(source)}/lock`

    expect((await call(sourceLockUrl, "PUT", roomLock, participantCookie)).status).toBe(403)
    expect((await call(sourceLockUrl, "PUT", roomLock, foreignCookie)).status).toBe(403)
    expect((await call(`${roomUrl(source, term2)}/lock`, "PUT", roomLock)).status).toBe(403)
    expect((await call(sourceLockUrl, "PUT", roomLock)).status).toBe(204)
    expect((await call(`${roomUrl(destination)}/lock`, "PUT", roomLock)).status).toBe(204)
    const locked = await call(path, "PUT", { roomId: source })
    expect(locked.status).toBe(409)
    expect(await locked.json()).toMatchObject({ code: "ROOM_LOCKED" })
    expect(await roomOf(applicationTermId)).toBeUndefined()
    expect((await call(path, "PUT", { roomId: source, confirmedRoomIds: [source] })).status).toBe(
      204,
    )

    const wrongRoom = await call(path, "PUT", {
      roomId: destination,
      confirmedRoomIds: [destination],
    })
    expect(wrongRoom.status).toBe(409)
    expect(await roomOf(applicationTermId)).toBe(source)
    const move = await call(path, "PUT", {
      roomId: destination,
      confirmedRoomIds: [source, destination],
    })
    expect(move.status).toBe(204)
    expect(await roomOf(applicationTermId)).toBe(destination)
    expect((await list()).rooms.filter(({ id }) => [source, destination].includes(id))).toEqual([
      expect.objectContaining({ id: source, isLocked: true }),
      expect.objectContaining({ id: destination, isLocked: true }),
    ])

    const occupied = await call(roomUrl(destination), "DELETE", { confirmLocked: true })
    expect(occupied.status).toBe(409)
    expect(await occupied.json()).toMatchObject({ code: "ROOM_HAS_ASSIGNMENTS" })
    expect((await call(path, "DELETE")).status).toBe(409)
    expect((await call(`${path}?confirmedRoomIds=`, "DELETE")).status).toBe(400)
    expect((await call(`${path}?confirmedRoomIds=${source}`, "DELETE")).status).toBe(409)
    expect(await roomOf(applicationTermId)).toBe(destination)
    expect(
      (await call(`${path}?confirmedRoomIds=${source}&confirmedRoomIds=${destination}`, "DELETE"))
        .status,
    ).toBe(204)
    expect(await roomOf(applicationTermId)).toBeUndefined()
    expect((await list()).rooms.find(({ id }) => id === destination)?.isLocked).toBe(true)
    expect((await call(roomUrl(destination), "DELETE")).status).toBe(409)
    expect((await call(roomUrl(destination), "DELETE", { confirmLocked: true })).status).toBe(204)
    expect((await call(sourceLockUrl, "PUT", { isLocked: false })).status).toBe(204)
    expect((await list()).rooms.find(({ id }) => id === source)?.isLocked).toBe(false)
  })

  it("confirms a locked same-named room for another term without leaving a partial assignment", async () => {
    const here = await makeRoom(term1, "Cross-term lock", 1)
    const later = await makeRoom(term2, "Cross-term lock", 1)
    const lockUrl = `/organizer/events/${eventId}/terms/${term2}/rooms/${later}/lock`
    const { rows } = await makeApplication("Two terms locked", [
      { termId: term1, status: "CONFIRMED" },
      { termId: term2, status: "CONFIRMED" },
    ])
    const path = `${base()}/${rows[term1]}`
    const input = { roomId: here, alsoTermIds: [term2] }
    expect((await call(lockUrl, "PUT", { isLocked: true })).status).toBe(204)

    expect((await call(path, "PUT", input)).status).toBe(409)
    expect(await roomOf(rows[term1])).toBeUndefined()
    expect(await roomOf(rows[term2])).toBeUndefined()
    expect((await call(path, "PUT", { ...input, confirmedRoomIds: [later] })).status).toBe(204)
    expect(await roomOf(rows[term1])).toBe(here)
    expect(await roomOf(rows[term2])).toBe(later)
  })
  it("places selected roommates across terms atomically and confirms only the needed locks and extra beds", async () => {
    await prisma.term.update({ where: { id: term3 }, data: { cancelledAt: null } })
    const source = await makeRoom(term1, "Group", 3)
    const target2 = await makeRoom(term2, "group", 2)
    const target3 = await makeRoom(term3, "Group", 1)
    const previous = await makeRoom(term3, "Previous group room", 1)
    const terms = [term1, term2, term3].map((termId) => ({ termId, status: "CONFIRMED" as const }))
    const { rows: jana } = await makeApplication("Group Jana", terms)
    const { rows: eva } = await makeApplication("Group Eva", terms)
    const { rows: petra } = await makeApplication("Group Petra", terms)
    const { rows: occupant } = await makeApplication("Group occupant", [terms[2]])
    for (const person of [jana, eva, petra]) {
      expect((await assign(person[term1], source)).status).toBe(204)
    }
    expect((await assign(eva[term3], previous, [], term3)).status).toBe(204)
    expect((await assign(occupant[term3], target3, [], term3)).status).toBe(204)
    await prisma.room.update({ where: { id: target3 }, data: { isLocked: true } })

    const path = `${base()}/rooms/${source}`
    const options = await call(`${path}/group-options`)
    expect(await options.json()).toMatchObject({
      participants: [
        { lastName: "Group Jana" },
        { lastName: "Group Eva" },
        { lastName: "Group Petra" },
      ],
      terms: [
        { termId: term2, room: { id: target2, freeBeds: 2, isLocked: false } },
        {
          termId: term3,
          room: { id: target3, freeBeds: 0, isLocked: true },
          applications: expect.arrayContaining([
            {
              id: eva[term3],
              applicationId: expect.any(String),
              roomAssignment: {
                room: { id: previous, name: "Previous group room", isLocked: false },
                isLocked: false,
              },
            },
          ]),
        },
      ],
    })
    expect((await call(`${path}/group-options`, "GET", undefined, foreignCookie)).status).toBe(403)

    const placement = (id: string, sourceRoomId: string | null = null) => ({
      applicationTermId: id,
      sourceRoomId,
      confirmLocked: false,
    })
    const destinations = [
      {
        termId: term2,
        roomId: target2,
        extraBeds: 0,
        placements: [placement(jana[term2]), placement(eva[term2])],
      },
      {
        termId: term3,
        roomId: target3,
        extraBeds: 0,
        placements: [placement(eva[term3], previous), placement(jana[term3])],
      },
    ]
    const save = (confirmedRoomIds: string[], session = cookie) =>
      call(`${path}/group-assignment`, "POST", { destinations, confirmedRoomIds }, session)
    expect((await save([target3], foreignCookie)).status).toBe(403)
    expect(await (await save([])).json()).toMatchObject({ code: "ROOM_LOCKED" })
    expect(await (await save([target3])).json()).toMatchObject({ code: "ROOM_FULL" })
    expect(await roomOf(jana[term2])).toBeUndefined()
    expect(await roomOf(eva[term3])).toBe(previous)
    destinations[1].extraBeds = 2
    expect((await save([target3])).status).toBe(204)
    expect((await save([target3])).status).toBe(204)
    expect(await roomOf(jana[term2])).toBe(target2)
    expect(await roomOf(eva[term2])).toBe(target2)
    expect(await roomOf(petra[term2])).toBeUndefined()
    expect(await roomOf(eva[term3])).toBe(target3)
    expect(await roomOf(jana[term3])).toBe(target3)
    expect(await roomOf(eva[term1])).toBe(source)
    expect(await prisma.room.findUnique({ where: { id: target3 } })).toMatchObject({
      extraBeds: 2,
      isLocked: true,
    })
  })

  it("offers terms without a same-named room but rejects a different destination", async () => {
    const source = await makeRoom(term1, "Group without match", 1)
    const other = await makeRoom(term2, "Not a match", 1)
    const { rows } = await makeApplication(
      "Group missing",
      [term1, term2].map((termId) => ({ termId, status: "CONFIRMED" })),
    )
    expect((await assign(rows[term1], source)).status).toBe(204)
    const path = `${base()}/rooms/${source}`
    const options = await call(`${path}/group-options`)
    expect(await options.json()).toMatchObject({ terms: [{ termId: term2, room: null }] })
    const result = await call(`${path}/group-assignment`, "POST", {
      confirmedRoomIds: [],
      destinations: [
        {
          termId: term2,
          roomId: other,
          extraBeds: 0,
          placements: [
            { applicationTermId: rows[term2], sourceRoomId: null, confirmLocked: false },
          ],
        },
      ],
    })
    expect(result.status).toBe(409)
    expect(await roomOf(rows[term2])).toBeUndefined()
  })

  describe("a move in several terms", () => {
    beforeAll(async () => {
      await prisma.term.update({ where: { id: term3 }, data: { cancelledAt: null } })
    })

    const terms = () =>
      [term1, term2, term3].map((termId) => ({
        termId,
        status: "CONFIRMED" as const,
      }))
    const expectConflict = async (response: Response, code: string) => {
      expect(response.status).toBe(409)
      expect(await response.json()).toMatchObject({ code })
    }

    it("lists available terms, assignments and locks, then moves together after scoped consent", async () => {
      const current = await makeRoom(term1, "Move current", 1)
      const here = await makeRoom(term1, "Move target", 2)
      const source = await makeRoom(term2, "Move source", 1)
      const full = await makeRoom(term2, "MOVE TARGET", 1)
      const free = await makeRoom(term3, "Move target", 2)
      const { rows } = await makeApplication("Multi-term move", terms())
      const occupant = await makeApplication("Full room occupant", [terms()[1]])
      await assign(rows[term1], current)
      await assign(rows[term2], source, undefined, term2)
      await assign(occupant.rows[term2], full, undefined, term2)
      await prisma.room.updateMany({
        where: { id: { in: [source, full] } },
        data: { isLocked: true },
      })
      await prisma.roomAssignment.update({
        where: { applicationTermId: rows[term2] },
        data: { isLocked: true },
      })
      const path = `${base()}/${rows[term1]}`
      const options = `${path}/move-options`
      const read = await call(options)
      expect(read.status).toBe(200)
      expect(await read.json()).toEqual([
        expect.objectContaining({
          termId: term2,
          currentAssignment: {
            isLocked: true,
            room: { id: source, name: "Move source", isLocked: true },
          },
          rooms: expect.arrayContaining([
            expect.objectContaining({ id: full, freeBeds: 0, isLocked: true }),
          ]),
        }),
        expect.objectContaining({
          termId: term3,
          currentAssignment: null,
          rooms: expect.arrayContaining([expect.objectContaining({ id: free, freeBeds: 2 })]),
        }),
      ])
      for (const session of [participantCookie, foreignCookie]) {
        expect((await call(options, "GET", undefined, session)).status).toBe(403)
      }
      expect((await call(`${base(term2)}/${rows[term1]}/move-options`)).status).toBe(403)

      const lockedChange = { termId: term2, sourceRoomId: source, destinationRoomId: full }
      const freeChange = { termId: term3, sourceRoomId: null, destinationRoomId: free }
      const move = (
        change: typeof lockedChange & { confirmLocked?: boolean; confirmExtraBed?: boolean },
        confirmedRoomIds: string[] = [],
      ) =>
        call(path, "PUT", {
          roomId: here,
          confirmLocked: true,
          confirmedRoomIds,
          move: { sourceRoomId: current, otherTerms: [freeChange, change] },
        })

      await expectConflict(await move(lockedChange, [source, full]), "ROOM_ASSIGNMENT_LOCKED")
      await expectConflict(
        await move({ ...lockedChange, confirmLocked: true }, [full]),
        "ROOM_LOCKED",
      )
      await expectConflict(
        await move({ ...lockedChange, confirmLocked: true }, [source, full]),
        "ROOM_FULL",
      )
      expect(await roomOf(rows[term1])).toBe(current)
      expect(await roomOf(rows[term2])).toBe(source)
      expect(await roomOf(rows[term3])).toBeUndefined()

      const confirmed = { ...lockedChange, confirmLocked: true, confirmExtraBed: true }
      expect((await move(confirmed, [source, full])).status).toBe(204)
      expect((await move(confirmed, [source, full])).status).toBe(204)
      expect(await roomOf(rows[term1])).toBe(here)
      expect(await roomOf(rows[term3])).toBe(free)
      expect(
        await prisma.roomAssignment.findUnique({ where: { applicationTermId: rows[term2] } }),
      ).toMatchObject({ roomId: full, isLocked: true })
      expect(await prisma.room.findUnique({ where: { id: full } })).toMatchObject({
        extraBeds: 1,
        isLocked: true,
      })
      expect(await prisma.room.findUnique({ where: { id: source } })).toMatchObject({
        isLocked: true,
      })
    })

    it("rejects foreign terms and stale source or destination without persisting the main move", async () => {
      const initial = await makeRoom(term1, "Stale move source", 2)
      const target = await makeRoom(term1, "Stale move target", 2)
      const later = await makeRoom(term2, "Stale move target", 2)
      const different = await makeRoom(term2, "Stale room", 2)
      const { rows } = await makeApplication("Stale move", terms().slice(0, 2))
      await assign(rows[term1], initial)
      await assign(rows[term2], different, undefined, term2)
      const foreign = await prisma.term.findFirstOrThrow({
        where: { organizationId: { not: organizationId } },
      })
      const path = `${base()}/${rows[term1]}`
      const change = {
        termId: term2,
        sourceRoomId: null as string | null,
        destinationRoomId: later,
      }
      const move = (other: typeof change) =>
        call(path, "PUT", {
          roomId: target,
          move: { sourceRoomId: initial, otherTerms: [other] },
        })
      expect((await call(path, "PUT", { roomId: target, move: [] })).status).toBe(400)
      expect(
        (
          await call(path, "PUT", {
            roomId: target,
            move: { sourceRoomId: initial, otherTerms: [null] },
          })
        ).status,
      ).toBe(400)
      expect((await move({ ...change, termId: foreign.id })).status).toBe(403)
      await expectConflict(await move(change), "ROOM_MOVE_OUTDATED")
      await expectConflict(
        await move({ ...change, sourceRoomId: different, destinationRoomId: different }),
        "ROOM_MOVE_OUTDATED",
      )
      expect(await roomOf(rows[term1])).toBe(initial)
      expect(await roomOf(rows[term2])).toBe(different)
    })

    it("lets one concurrent move take the last bed and rolls back the other move", async () => {
      const initial = await makeRoom(term1, "Concurrent move source", 2)
      const target = await makeRoom(term1, "Concurrent move target", 2)
      const later = await makeRoom(term2, "Concurrent move target", 1)
      const first = await makeApplication("Race first", terms().slice(0, 2))
      const second = await makeApplication("Race second", terms().slice(0, 2))
      for (const { rows } of [first, second]) await assign(rows[term1], initial)
      const results = await Promise.all(
        [first, second].map(({ rows }) =>
          call(`${base()}/${rows[term1]}`, "PUT", {
            roomId: target,
            move: {
              sourceRoomId: initial,
              otherTerms: [{ termId: term2, sourceRoomId: null, destinationRoomId: later }],
            },
          }),
        ),
      )
      expect(results.map(({ status }) => status).sort()).toEqual([204, 409])
      for (const [index, response] of results.entries()) {
        const { rows } = [first, second][index]
        if (response.status === 409) {
          expect(await response.json()).toMatchObject({ code: "ROOM_FULL" })
          expect(await roomOf(rows[term1])).toBe(initial)
          expect(await roomOf(rows[term2])).toBeUndefined()
        } else {
          expect(await roomOf(rows[term1])).toBe(target)
          expect(await roomOf(rows[term2])).toBe(later)
        }
      }
      expect(await prisma.room.findUnique({ where: { id: later } })).toMatchObject({ extraBeds: 0 })
    })
  })
})
