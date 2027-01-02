// US-65: the organizer sets up transport to a term, the participant chooses it for each of their
// terms, the organizer sees who goes.
import { PrismaService } from "@/core/prisma/prisma.service"
import type { Notification } from "@/generated/prisma/client"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { toApplicationCode } from "@/modules/participants/domain/my-application"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

type Summary = {
  id: string
  kind: string
  name: string
  departurePlace: string | null
  instructions: string | null
  participantsCount: number
  capacity: number | null
  exceededBy: number
  exceededByNextChoice: number
}
type TermListing = { termId: string; transports: Summary[] }
type Listing = { terms: TermListing[] }
type Participants = {
  name: string
  kind: string
  termId: string
  capacity: number | null
  taken: number
  exceededBy: number
  absent: { applicationId: string; reason: string; at: string | null; phone: string | null }[]
  participants: { applicationId: string }[]
}
type Offer = {
  terms: {
    termId: string
    selectedTransportId: string | null
    options: { id: string }[]
  }[]
}

describe("transport (integration)", () => {
  let prisma: PrismaService
  let organizer: string
  let otherOrganizer: string
  let participant: string
  let eventId: string
  let applicationId: string
  let termId: string
  let otherTermId: string
  let termEndsOn: string
  let transportId: string

  const send = (path: string, cookie: string, method = "GET", body?: unknown): Promise<Response> =>
    fetch(api(path), {
      method,
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  const base = () => `/organizer/events/${eventId}/transport`
  const mine = () => `/participant/applications/${applicationId}/transport`
  const listing = async (): Promise<Listing> => (await send(base(), organizer)).json()
  const inTerm = async (): Promise<TermListing> =>
    (await listing()).terms.find((term) => term.termId === termId)!
  const offer = async (): Promise<Offer> => (await send(mine(), participant)).json()
  const bus = () => ({
    kind: "SCHEDULED",
    termId,
    name: "Autobus z Prahy",
    departurePlace: "Praha, Černý Most · nástupiště 3",
    departureAt: `${termEndsOn}T06:00:00.000Z`,
  })

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    organizer = await signIn("organizator@example.com", "password1")
    otherOrganizer = await signIn("organizator2@example.com", "password2")
    participant = await signIn("ucastnik@example.com", "password4")
    const application = await prisma.application.findFirstOrThrow({
      where: {
        user: { email: "ucastnik@example.com" },
        event: { publicToken: "demo-letni-kemp-2027" },
      },
      include: { terms: { include: { term: true }, orderBy: { term: { startsOn: "asc" } } } },
    })
    applicationId = application.id
    eventId = application.eventId
    const active = application.terms.filter((row) => row.status !== "CANCELLED")
    termId = active[0].termId
    otherTermId = active[1].termId
    termEndsOn = active[0].term.endsOn.toISOString().slice(0, 10)
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("lets the organizer add and edit a way of transport of a term", async () => {
    const created = await send(base(), organizer, "POST", bus())
    expect(created.status).toBe(204)
    const [added] = (await inTerm()).transports
    transportId = added.id
    expect(added).toMatchObject({ name: "Autobus z Prahy", participantsCount: 0 })

    const { name, departurePlace, departureAt } = bus()
    const fields = { name, departurePlace, departureAt }
    const edited = await send(`${base()}/${transportId}`, organizer, "PUT", {
      ...fields,
      name: "Autobus z Brna",
    })
    expect(edited.status).toBe(204)
    expect((await inTerm()).transports[0].name).toBe("Autobus z Brna")
  })

  it("rejects an invalid way of transport", async () => {
    const response = await send(base(), organizer, "POST", {
      ...bus(),
      name: " ",
      departureAt: "tomorrow",
    })
    expect(response.status).toBe(400)
  })

  it("does not offer a departure after the term ends", async () => {
    const late = new Date(`${termEndsOn}T12:00:00.000Z`)
    late.setUTCDate(late.getUTCDate() + 1)
    const response = await send(base(), organizer, "POST", {
      ...bus(),
      departureAt: late.toISOString(),
    })
    expect(response.status).toBe(400)
    expect((await response.json()).code).toBe("TRANSPORT_AFTER_TERM_END")
    const { name, departurePlace, departureAt } = bus()
    const fields = { name, departurePlace, departureAt }
    const edited = await send(`${base()}/${transportId}`, organizer, "PUT", {
      ...fields,
      departureAt: late.toISOString(),
    })
    expect(edited.status).toBe(400)
  })

  it("keeps transport of an organization away from another one and from participants", async () => {
    expect((await send(base(), otherOrganizer)).status).toBe(403)
    expect((await send(base(), otherOrganizer, "POST", bus())).status).toBe(403)
    const { name, departurePlace, departureAt } = bus()
    const fields = { name, departurePlace, departureAt }
    expect((await send(`${base()}/${transportId}`, otherOrganizer, "PUT", fields)).status).toBe(403)
    expect((await send(base(), participant)).status).toBe(403)
  })

  it("lets the participant choose a way of transport for each term separately", async () => {
    const before = (await offer()).terms.find((term) => term.termId === termId)!
    expect(before).toMatchObject({ selectedTransportId: null })
    expect(before.options.map((option) => option.id)).toEqual([transportId])
    expect((await offer()).terms.find((term) => term.termId === otherTermId)!.options).toEqual([])

    const chosen = await send(mine(), participant, "PUT", { termId, transportId })
    expect(chosen.status).toBe(204)
    const after = await offer()
    expect(after.terms.find((term) => term.termId === termId)!.selectedTransportId).toBe(
      transportId,
    )
    expect(after.terms.find((term) => term.termId === otherTermId)!.selectedTransportId).toBeNull()
  })

  it("does not let a participant touch someone else's application or a transport of another term", async () => {
    expect((await send(mine(), organizer)).status).toBe(403)
    const foreign = await prisma.application.findFirstOrThrow({
      where: { user: { email: { not: "ucastnik@example.com" } } },
    })
    expect(
      (await send(`/participant/applications/${foreign.id}/transport`, participant)).status,
    ).toBe(403)
    expect(
      (await send(mine(), participant, "PUT", { termId: otherTermId, transportId })).status,
    ).toBe(403)
  })

  it("lists the participants of a transport", async () => {
    expect((await inTerm()).transports[0].participantsCount).toBe(1)

    const body: Participants = await (
      await send(`${base()}/${transportId}/participants`, organizer)
    ).json()
    expect(body).toMatchObject({ name: "Autobus z Brna", termId })
    expect(body.participants.map((p) => p.applicationId)).toEqual([applicationId])
  })

  it("lists eligible term participants and assigns transport atomically through the last day (#1116)", async () => {
    const people = await prisma.application.findMany({
      where: { eventId },
      orderBy: { id: "asc" },
      take: 4,
      select: { id: true, organizationId: true },
    })
    const [first, second, waiting, archived] = people.map(({ id }) => id)
    const { organizationId } = people[0]
    const today = todayInPrague(new Date())
    const yesterday = new Date(today.getTime() - 86_400_000)
    const term = await prisma.term.create({
      data: {
        organizationId,
        eventId,
        number: 998,
        priceCzk: 100,
        startsOn: yesterday,
        endsOn: today,
        transports: {
          create: [
            { organizationId, name: "Bulk test bus", capacity: 1 },
            { organizationId, name: "", kind: "OWN" },
          ],
        },
      },
      include: { transports: true },
    })
    const ride = term.transports.find(({ kind }) => kind === "SCHEDULED")!
    const own = term.transports.find(({ kind }) => kind === "OWN")!
    const endpoint = `${base()}/terms/${term.id}/participants`
    const choices = async () =>
      (
        await prisma.applicationTerm.findMany({
          where: { termId: term.id },
          select: { applicationId: true, transportId: true },
        })
      ).filter(({ transportId }) => transportId !== null)
    const history = () =>
      prisma.applicationEdit.findMany({
        where: {
          applicationId: { in: [first, second] },
          after: { path: ["termId"], equals: term.id },
        },
      })
    const assign = (applicationIds: string[], selected = ride.id, cookie = organizer) =>
      send(endpoint, cookie, "PUT", { applicationIds, transportId: selected })
    try {
      await prisma.applicationTerm.createMany({
        data: people.map(({ id }, index) => ({
          applicationId: id,
          organizationId,
          termId: term.id,
          priceCzk: 100,
          status: index < 2 ? "CONFIRMED" : index === 2 ? "WAITLISTED" : "ARCHIVED",
        })),
      })
      expect((await send(endpoint, otherOrganizer)).status).toBe(403)
      expect((await send(endpoint, participant)).status).toBe(403)
      expect((await send(`${base()}/terms/missing/participants`, organizer)).status).toBe(403)
      const roster = await (await send(endpoint, organizer)).json()
      expect(roster).toEqual({
        isEditable: true,
        participants: expect.arrayContaining([
          expect.objectContaining({ applicationId: first, transportId: null, isEditable: true }),
          expect.objectContaining({ applicationId: second, transportId: null, isEditable: true }),
        ]),
      })
      expect(roster.participants).toHaveLength(2)
      expect((await assign([first, waiting])).status).toBe(403)
      expect((await assign([first, archived])).status).toBe(409)
      expect((await assign([first], transportId)).status).toBe(403)
      expect((await assign([first], ride.id, otherOrganizer)).status).toBe(403)
      expect(await choices()).toEqual([])
      expect(await history()).toEqual([])

      const beforeEmails = await prisma.emailJob.count()
      expect((await assign([first], own.id)).status).toBe(204)
      const preview = await send(endpoint + "/assignment-preview", organizer, "POST", {
        applicationIds: [first, second],
        transportId: ride.id,
      })
      expect(preview.status).toBe(200)
      expect(await preview.json()).toEqual({ replacedCount: 1, exceededBy: 1 })

      expect((await assign([first, second])).status).toBe(204)
      expect((await assign([first, second])).status).toBe(204)
      expect(await choices()).toEqual(
        expect.arrayContaining([
          { applicationId: first, transportId: ride.id },
          { applicationId: second, transportId: ride.id },
        ]),
      )
      expect(await choices()).toHaveLength(2)
      expect(await history()).toHaveLength(3)
      expect(await prisma.emailJob.count()).toBe(beforeEmails)

      await prisma.term.update({ where: { id: term.id }, data: { endsOn: yesterday } })
      const closed = await (await send(endpoint, organizer)).json()
      expect(closed.isEditable).toBe(false)
      expect(closed.participants).toHaveLength(3)
      expect(closed.participants).toContainEqual(
        expect.objectContaining({ applicationId: archived, isEditable: false }),
      )
      expect((await assign([first, second], own.id)).status).toBe(409)
      expect(await history()).toHaveLength(3)
    } finally {
      await prisma.applicationEdit.deleteMany({
        where: { after: { path: ["termId"], equals: term.id } },
      })
      await prisma.term.delete({ where: { id: term.id } })
    }
  })

  it("prints confirmed passengers through the term and archived passengers afterwards", async () => {
    const statuses = ["CONFIRMED", "ARCHIVED", "WAITLISTED", "TO_EVALUATE", "CANCELLED"] as const
    const people = await prisma.application.findMany({
      where: { eventId },
      orderBy: { id: "asc" },
      take: statuses.length,
      select: { id: true, organizationId: true },
    })
    const { organizationId } = people[0]
    const term = await prisma.term.create({
      data: {
        organizationId,
        eventId,
        number: 999,
        priceCzk: 100,
        startsOn: new Date("2037-07-12"),
        endsOn: new Date("2037-07-18"),
        transports: { create: { organizationId, name: "Print test bus" } },
      },
      include: { transports: true },
    })
    try {
      const ride = term.transports[0]
      await prisma.applicationTerm.createMany({
        data: statuses.map((status, i) => ({
          status,
          applicationId: people[i].id,
          organizationId,
          termId: term.id,
          transportId: ride.id,
          priceCzk: 100,
        })),
      })
      const endpoint = `${base()}/${ride.id}/participants`
      const ids = async (path: string): Promise<string[]> => {
        const response = await send(path, organizer)
        expect(response.status).toBe(200)
        const body: Participants = await response.json()
        return body.participants.map((person) => person.applicationId).sort()
      }
      expect(await ids(endpoint)).toEqual(people.slice(0, 4).map((person) => person.id))
      expect(await ids(`${endpoint}?forPrint=true`)).toEqual([people[0].id])

      await prisma.term.update({
        where: { id: term.id },
        data: { startsOn: new Date("2022-07-12"), endsOn: new Date("2022-07-18") },
      })
      expect(await ids(`${endpoint}?forPrint=true`)).toEqual([people[1].id])
    } finally {
      await prisma.term.delete({ where: { id: term.id } })
    }
  })

  it("stores an informative capacity, shows an excess and lists who will not be on the ride", async () => {
    const people = await prisma.application.findMany({
      where: { eventId },
      orderBy: { id: "asc" },
      take: 5,
      select: { id: true, organizationId: true },
    })
    const [rider, waiting, late, own, none] = people
    const { organizationId } = rider
    const term = await prisma.term.create({
      data: {
        organizationId,
        eventId,
        number: 998,
        priceCzk: 100,
        startsOn: new Date("2037-07-12"),
        endsOn: new Date("2037-07-18"),
        transports: { create: { organizationId, name: "", kind: "OWN" } },
      },
      include: { transports: true },
    })
    try {
      const ride = {
        name: "Capacity ride",
        departurePlace: "Praha",
        departureAt: "2037-07-12T06:00:00.000Z",
      }
      const post = (capacity: unknown) =>
        send(base(), organizer, "POST", {
          ...ride,
          kind: "SCHEDULED",
          termId: term.id,
          capacity,
        })
      for (const invalid of [0, -3]) {
        const response = await post(invalid)
        expect(response.status).toBe(400)
        expect((await response.json()).code).toBe("TRANSPORT_CAPACITY_INVALID")
      }
      for (const invalid of ["forty", 1.5, 3_000_000_000]) {
        expect((await post(invalid)).status).toBe(400)
      }
      expect((await post(45)).status).toBe(204)

      const read = async () =>
        (await listing()).terms.find((item) => item.termId === term.id)!.transports
      const added = (await read()).find((item) => item.kind === "SCHEDULED")!
      expect(added.capacity).toBe(45)
      const edit = (id: string, body: object) => send(`${base()}/${id}`, organizer, "PUT", body)
      expect((await edit(added.id, { ...ride, capacity: 1 })).status).toBe(204)
      expect((await edit(term.transports[0].id, { capacity: 5 })).status).toBe(204)
      expect((await read()).map((item) => item.capacity)).toEqual([1, null])
      expect(
        (await send(`${base()}/${added.id}`, otherOrganizer, "PUT", { ...ride, capacity: 9 }))
          .status,
      ).toBe(403)

      const row = (applicationId: string, status: "CONFIRMED" | "WAITLISTED" = "CONFIRMED") => ({
        applicationId,
        status,
        organizationId,
        termId: term.id,
        priceCzk: 100,
      })
      await prisma.applicationTerm.createMany({
        data: [
          row(rider.id),
          // Not confirmed: never in the list, even with a late arrival.
          { ...row(waiting.id, "WAITLISTED"), lateArrivalAt: new Date("2037-07-13T07:00:00Z") },
          { ...row(late.id), lateArrivalAt: new Date("2037-07-13T07:00:00Z") },
          { ...row(own.id), transportId: term.transports[0].id },
          row(none.id),
        ],
      })
      // Over the capacity of one seat: choosing is never blocked.
      for (const person of [rider, waiting]) {
        const chosen = await send(
          `/organizer/applications/${person.id}/transport`,
          organizer,
          "PUT",
          { termId: term.id, transportId: added.id },
        )
        expect(chosen.status).toBe(204)
      }

      const listed = (await read())[0]
      // Two people chose a ride of one seat; exactly the capacity is no excess, one more is.
      expect(listed).toMatchObject({
        capacity: 1,
        participantsCount: 2,
        exceededBy: 1,
        exceededByNextChoice: 2,
      })
      expect((await edit(added.id, { ...ride, capacity: 2 })).status).toBe(204)
      expect((await read())[0]).toMatchObject({ exceededBy: 0, exceededByNextChoice: 1 })
      expect((await edit(added.id, { ...ride })).status).toBe(204)
      expect((await read())[0]).toMatchObject({
        capacity: null,
        exceededBy: 0,
        exceededByNextChoice: 0,
      })
      expect((await edit(added.id, { ...ride, capacity: 1 })).status).toBe(204)
      expect(listed).not.toHaveProperty("absent")
      const participants = (query: string): Promise<Participants> =>
        send(`${base()}/${added.id}/participants${query}`, organizer).then((response) =>
          response.json(),
        )
      // The people who will not be on the ride, with phones, are for the printed list only.
      const printed = await participants("?forPrint=true")
      expect(printed).toMatchObject({ capacity: 1, taken: 2, exceededBy: 1 })
      expect(
        printed.absent.map(({ applicationId, reason, at }) => [applicationId, reason, at]),
      ).toEqual([
        [late.id, "LATE_ARRIVAL", "2037-07-13T09:00"],
        [own.id, "OWN_TRANSPORT", null],
        [none.id, "NOT_CHOSEN", null],
      ])
      expect(printed.absent[0]).toHaveProperty("phone")
      expect(await participants("")).toMatchObject({ capacity: 1, exceededBy: 1, absent: [] })
      // Once the term is over there is nothing to solve: no warning anywhere.
      await prisma.term.update({
        where: { id: term.id },
        data: { startsOn: new Date("2022-07-12"), endsOn: new Date("2022-07-18") },
      })
      expect((await read())[0]).toMatchObject({
        participantsCount: 2,
        exceededBy: 0,
        exceededByNextChoice: 0,
      })
      expect(await participants("")).toMatchObject({ taken: 2, exceededBy: 0 })
      expect((await send(`${base()}/${added.id}/participants`, otherOrganizer)).status).toBe(403)
    } finally {
      await prisma.term.delete({ where: { id: term.id } })
    }
  })

  it("adds own transport on request, at most one per term, with instructions only", async () => {
    expect((await inTerm()).transports.some((item) => item.kind === "OWN")).toBe(false)
    const own = {
      kind: "OWN",
      termId,
      instructions: "Parkoviště za bránou, vjezd z hlavní silnice.",
    }
    expect((await send(base(), organizer, "POST", own)).status).toBe(204)
    const second = await send(base(), organizer, "POST", own)
    expect(second.status).toBe(409)
    expect((await second.json()).code).toBe("TRANSPORT_OWN_EXISTS")

    const added = (await inTerm()).transports.find((item) => item.kind === "OWN")!
    expect(added).toMatchObject({
      name: "",
      departurePlace: null,
      instructions: "Parkoviště za bránou, vjezd z hlavní silnice.",
    })
    // Own transport is chosen like any other and its participants are listed the same way.
    expect((await send(mine(), participant, "PUT", { termId, transportId: added.id })).status).toBe(
      204,
    )
    const listed: Participants = await (
      await send(`${base()}/${added.id}/participants`, organizer)
    ).json()
    expect(listed).toMatchObject({ kind: "OWN", name: "" })
    expect(listed.participants.map((p) => p.applicationId)).toEqual([applicationId])
    expect((await send(`${base()}/${added.id}?confirmed=true`, organizer, "DELETE")).status).toBe(
      204,
    )
  })

  it("deletes a transport nobody chose without a confirmation", async () => {
    await send(base(), organizer, "POST", {
      kind: "SCHEDULED",
      termId,
      name: "Empty bus",
      departurePlace: "Brno",
      departureAt: "2027-07-01T06:00:00.000Z",
    })
    const empty = (await inTerm()).transports.find((item) => item.name === "Empty bus")!
    expect((await send(`${base()}/${empty.id}`, organizer, "DELETE")).status).toBe(204)
  })

  it("answers 409 when own transport is added at the same time", async () => {
    const own = { kind: "OWN", termId }
    const results = await Promise.all([
      send(base(), organizer, "POST", own),
      send(base(), organizer, "POST", own),
    ])
    expect(results.map((r) => r.status).sort()).toEqual([204, 409])
    await prisma.transport.deleteMany({ where: { termId, kind: "OWN" } })
  })

  it("requires name, place and time of a ride but not of own transport", async () => {
    const incomplete = await send(base(), organizer, "POST", {
      kind: "SCHEDULED",
      termId,
      name: "X",
    })
    expect(incomplete.status).toBe(400)
  })

  it("distinguishes namesakes on the removed bus and preserves choices on a bus of the same name", async () => {
    const applicant = await prisma.application.findUniqueOrThrow({
      where: { id: applicationId },
      include: { event: { select: { name: true } } },
    })
    const { organizationId } = applicant
    const otherAccount = await prisma.user.findUniqueOrThrow({
      where: { email: "ucastnik2@example.com" },
    })
    const term = await prisma.term.create({
      data: {
        organizationId,
        eventId,
        number: 996,
        name: "Outdoor camp",
        priceCzk: 100,
        startsOn: new Date("2037-07-12"),
        endsOn: new Date("2037-07-18"),
        transports: {
          create: [
            {
              organizationId,
              name: "Bus",
              departurePlace: "Praha",
              departureAt: new Date("2037-07-12T06:00:00Z"),
            },
            {
              organizationId,
              name: "Bus",
              departurePlace: "Brno",
              departureAt: new Date("2037-07-12T07:00:00Z"),
            },
          ],
        },
      },
      include: { transports: true },
    })
    const removed = term.transports.find((ride) => ride.departurePlace === "Praha")!
    const other = term.transports.find((ride) => ride.departurePlace === "Brno")!
    const where = { kind: "TRANSPORT_REMOVED", params: { path: ["termId"], equals: term.id } }
    try {
      const created = await prisma.application.createManyAndReturn({
        data: [otherAccount, { id: applicant.userId, email: applicant.email }].map(
          (account, index) => ({
            organizationId,
            eventId,
            firstName: applicant.firstName,
            lastName: applicant.lastName,
            birthDate: new Date(Date.UTC(applicant.birthDate.getUTCFullYear() - index - 1, 0, 1)),
            gender: applicant.gender,
            email: account.email,
            userId: account.id,
            consentAt: new Date(),
            accessToken: `${term.id}-${index}`,
          }),
        ),
        select: { id: true, userId: true, number: true },
      })
      const unaffected = created.find(({ userId }) => userId === otherAccount.id)!
      const namesake = created.find(({ userId }) => userId === applicant.userId)!
      const affected = [applicant, namesake]
      const people = [unaffected, ...affected]
      await prisma.applicationTerm.createMany({
        data: people.map(({ id }) => ({
          organizationId,
          applicationId: id,
          termId: term.id,
          priceCzk: 100,
          status: "CONFIRMED" as const,
          transportId: id === unaffected.id ? other.id : removed.id,
        })),
      })
      expect(
        (await send(`${base()}/${removed.id}?confirmed=true`, organizer, "DELETE")).status,
      ).toBe(204)
      const recipients = await prisma.notification.findMany({
        where,
        select: { applicationId: true, userId: true, params: true },
      })
      expect(recipients).toHaveLength(affected.length)
      for (const { id, userId, number } of affected) {
        expect(recipients).toContainEqual({
          applicationId: id,
          userId,
          params: expect.objectContaining({
            termName: "Outdoor camp",
            applicationCode: toApplicationCode(applicant.event.name, number),
            transportName: "Bus",
            departurePlace: "Praha",
            departureAt: "2037-07-12T06:00:00.000Z",
          }),
        })
      }
      expect(
        await prisma.applicationTerm.findMany({
          where: { termId: term.id, transportId: { not: null } },
          select: { applicationId: true, transportId: true },
        }),
      ).toEqual([{ applicationId: unaffected.id, transportId: other.id }])
    } finally {
      await prisma.notification.deleteMany({ where })
      await prisma.application.deleteMany({
        where: { eventId, accessToken: { startsWith: `${term.id}-` } },
      })
      await prisma.term.delete({ where: { id: term.id } })
    }
  })

  it("numbers all terms on the same dates even if one is named like another's number", async () => {
    const { organizationId } = await prisma.application.findUniqueOrThrow({
      where: { id: applicationId },
      select: { organizationId: true },
    })
    const terms = await prisma.term.createManyAndReturn({
      data: [992, 995, 994].map((number) => ({
        organizationId,
        eventId,
        number,
        name: number === 994 ? "Termín 992" : null,
        startsOn: new Date("2037-07-12"),
        endsOn: new Date("2037-07-18"),
        priceCzk: 100,
      })),
    })
    try {
      for (const { id } of terms) {
        const own = await prisma.transport.create({
          data: {
            organizationId,
            termId: id,
            kind: "OWN",
            name: "",
            applicationTerms: {
              create: {
                organizationId,
                applicationId,
                termId: id,
                status: "CONFIRMED",
                priceCzk: 100,
              },
            },
          },
        })
        expect((await send(`${base()}/${own.id}?confirmed=true`, organizer, "DELETE")).status).toBe(
          204,
        )
      }
      const notices: unknown = await (
        await send("/notifications?transportRemoved=true", participant)
      ).json()
      for (const { id, number } of terms) {
        expect(notices).toContainEqual(
          expect.objectContaining({
            kind: "TRANSPORT_REMOVED",
            applicationId,
            params: expect.objectContaining({ termId: id, termNumber: number }),
          }),
        )
      }
    } finally {
      const ids = terms.map(({ id }) => id)
      await prisma.notification.deleteMany({
        where: {
          applicationId,
          kind: "TRANSPORT_REMOVED",
          OR: ids.map((id) => ({ params: { path: ["termId"], equals: id } })),
        },
      })
      await prisma.term.deleteMany({ where: { id: { in: ids } } })
    }
  })

  it("deletes a transport and leaves its participants with no transport chosen", async () => {
    await send(mine(), participant, "PUT", { termId, transportId })
    expect((await send(`${base()}/${transportId}`, otherOrganizer, "DELETE")).status).toBe(403)
    expect((await inTerm()).transports).toHaveLength(1)

    const previous = await prisma.notification.findMany({
      where: { kind: "TRANSPORT_REMOVED" },
      select: { id: true },
    })
    const notices = (): Promise<Notification[]> =>
      prisma.notification.findMany({
        where: { kind: "TRANSPORT_REMOVED", id: { notIn: previous.map(({ id }) => id) } },
      })
    type TermOverview = { termId: string; transportOffered: boolean; transportDecided: boolean }
    const overview = async (): Promise<TermOverview | undefined> => {
      const detail: { terms: TermOverview[] } = await (
        await send(`/participant/applications/${applicationId}`, participant)
      ).json()
      return detail.terms.find((term) => term.termId === termId)
    }
    const ride = (await inTerm()).transports[0]
    await send(base(), organizer, "POST", { kind: "OWN", termId })
    const own = (await inTerm()).transports.find((item) => item.kind === "OWN")!
    expect(await overview()).toMatchObject({ transportOffered: true, transportDecided: true })
    // Somebody chose it: without the confirmation the server refuses and says how many.
    const refused = await send(`${base()}/${transportId}`, organizer, "DELETE")
    expect(refused.status).toBe(409)
    expect(await refused.json()).toMatchObject({
      code: "TRANSPORT_HAS_PARTICIPANTS",
      params: { count: "1" },
    })
    expect(await notices()).toHaveLength(0)

    expect(
      (await send(`${base()}/${transportId}?confirmed=true`, organizer, "DELETE")).status,
    ).toBe(204)
    const application = await prisma.application.findUniqueOrThrow({ where: { id: applicationId } })
    expect(await notices()).toMatchObject([
      {
        userId: application.userId,
        applicationId,
        type: "REQUEST",
        params: {
          termId,
          transportName: ride.name,
          participantName: `${application.firstName} ${application.lastName}`,
        },
      },
    ])
    expect(await overview()).toMatchObject({ transportOffered: true, transportDecided: false })
    await send(mine(), participant, "PUT", { termId, transportId: own.id })
    expect((await send(`${base()}/${own.id}?confirmed=true`, organizer, "DELETE")).status).toBe(204)
    expect(await notices()).toHaveLength(2)
    expect(
      (await notices()).find(({ params }) => !("transportName" in (params as object))),
    ).toMatchObject({ applicationId, params: { termId } })
    expect(await overview()).toMatchObject({ transportOffered: false, transportDecided: false })
    const row = (await offer()).terms.find((term) => term.termId === termId)!
    expect(row.selectedTransportId).toBeNull()
    expect((await send(`${base()}/${transportId}`, organizer, "DELETE")).status).toBe(403)
  })

  it("leaves out participants of a cancelled term", async () => {
    await send(mine(), participant, "PUT", { termId, transportId })
    await prisma.term.update({ where: { id: termId }, data: { cancelledAt: new Date() } })

    expect((await listing()).terms.some((term) => term.termId === termId)).toBe(false)
    expect((await offer()).terms.some((term) => term.termId === termId)).toBe(false)
    // The overview no longer asks for a transport to it.
    const overview: { terms: { termId: string; transportOffered: boolean }[] } = await (
      await send(`/participant/applications/${applicationId}`, participant)
    ).json()
    expect(overview.terms.find((term) => term.termId === termId)?.transportOffered).toBe(false)
  })

  it("lists only scoped stay changes, sorted by their recorded time in Prague (#661)", async () => {
    const endpoint = `${base()}/terms/${termId}/stay-changes`
    const rows = await prisma.applicationTerm.findMany({
      where: { termId },
      orderBy: { id: "asc" },
      include: { application: { select: { firstName: true, lastName: true } } },
    })
    const [confirmed, waitlisted, cancelled, archived] = rows
    const name = `${confirmed.application.firstName} ${confirmed.application.lastName}`
    const archivedName = `${archived.application.firstName} ${archived.application.lastName}`
    const early = new Date("2037-07-13T07:00:00Z")
    const late = new Date("2037-07-14T16:30:00Z")

    await prisma.applicationTerm.updateMany({
      where: { termId },
      data: { lateArrivalAt: null, earlyDepartureAt: null },
    })
    const period = await prisma.term.findUniqueOrThrow({
      where: { id: termId },
      select: { startsOn: true, endsOn: true, cancelledAt: true },
    })
    try {
      await prisma.term.update({
        where: { id: termId },
        data: {
          startsOn: new Date("2037-07-12"),
          endsOn: new Date("2037-07-18"),
          cancelledAt: null,
        },
      })
      await prisma.applicationTerm.update({
        where: { id: confirmed.id },
        data: { status: "CONFIRMED", lateArrivalAt: early, earlyDepartureAt: late },
      })
      await prisma.applicationTerm.update({
        where: { id: waitlisted.id },
        data: { status: "WAITLISTED", lateArrivalAt: early },
      })
      await prisma.applicationTerm.update({
        where: { id: cancelled.id },
        data: { status: "CANCELLED", lateArrivalAt: early },
      })
      await prisma.applicationTerm.update({
        where: { id: archived.id },
        data: { status: "ARCHIVED", lateArrivalAt: early },
      })
      const response = await send(endpoint, organizer)
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual([
        { applicationId: confirmed.applicationId, name, kind: "ARRIVAL", at: "2037-07-13T09:00" },
        { applicationId: confirmed.applicationId, name, kind: "DEPARTURE", at: "2037-07-14T18:30" },
      ])
      expect((await send(endpoint, otherOrganizer)).status).toBe(403)
      expect((await send(endpoint, participant)).status).toBe(403)
      expect((await send(`${base()}/terms/missing/stay-changes`, organizer)).status).toBe(403)
      expect(
        await (await send(`${base()}/terms/${otherTermId}/stay-changes`, organizer)).json(),
      ).toEqual([])

      await prisma.term.update({
        where: { id: termId },
        data: { startsOn: new Date("2022-07-12"), endsOn: new Date("2022-07-18") },
      })
      const historicalArrival = new Date("2022-07-13T07:00:00Z")
      await prisma.applicationTerm.update({
        where: { id: archived.id },
        data: { lateArrivalAt: historicalArrival },
      })
      expect(await (await send(endpoint, organizer)).json()).toEqual([
        {
          applicationId: archived.applicationId,
          name: archivedName,
          kind: "ARRIVAL",
          at: "2022-07-13T09:00",
        },
      ])
    } finally {
      await prisma.$transaction([
        prisma.term.update({ where: { id: termId }, data: period }),
        ...rows.map(({ id, status, lateArrivalAt, earlyDepartureAt }) =>
          prisma.applicationTerm.update({
            where: { id },
            data: { status, lateArrivalAt, earlyDepartureAt },
          }),
        ),
      ])
    }
  })
})
