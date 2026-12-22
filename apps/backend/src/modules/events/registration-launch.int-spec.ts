import { randomUUID } from "node:crypto"
import { PrismaService } from "@/core/prisma/prisma.service"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

const FUTURE_WALL_TIME = "2099-06-01T09:00"
const ADJUSTED_WALL_TIME = "2099-06-01T10:30"

describe("registration launch (integration)", () => {
  let prisma: PrismaService
  let organizer: string
  let foreign: string
  let organizationId: string

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    organizer = await signIn("organizator@example.com", "password1")
    foreign = await signIn("organizator2@example.com", "password2")
    const event = await prisma.event.findUniqueOrThrow({
      where: { publicToken: "demo-letni-kemp-2027" },
    })
    organizationId = event.organizationId
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  const request = (id: string, path = "", method = "GET", json?: object, cookie = organizer) =>
    fetch(api(`/organizer/events/${id}${path}`), {
      method,
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: json && JSON.stringify(json),
    })

  const schedule = (id: string, scheduledFor: string | null, cookie = organizer) =>
    request(id, "/registration-schedule", "PUT", { scheduledFor }, cookie)
  const launch = (id: string, cookie = organizer) =>
    request(id, "/registration-launch", "POST", undefined, cookie)
  const detail = async (id: string) => (await request(id)).json()

  const fixture = async ({ hasRoom = true, started = false } = {}) => {
    const event = await prisma.event.create({
      data: {
        organizationId,
        name: "Registration launch",
        publicToken: randomUUID(),
        publishedInCatalog: true,
        photo: {
          create: { fileName: "photo.png", contentType: "image/png", data: new Uint8Array([0]) },
        },
        terms: {
          create: {
            organizationId,
            number: 1,
            priceCzk: 1000,
            startsOn: new Date(started ? "2020-07-01" : "2099-07-01"),
            endsOn: new Date(started ? "2020-07-07" : "2099-07-07"),
            ...(hasRoom && {
              rooms: { create: { organizationId, name: "Room", capacity: 4, gender: "FEMALE" } },
            }),
          },
        },
      },
      include: { terms: true },
    })
    return { ...event, termId: event.terms[0].id }
  }

  it("identifies which organizers' launch dates were written by the migration", async () => {
    const event = await fixture()
    await prisma.$executeRaw`
      UPDATE "event" SET "registrationLaunchedAt" = (
        SELECT "started_at" FROM "_prisma_migrations"
        WHERE "migration_name" = '20261220091000_registration_launch'
      ) WHERE "id" = ${event.id}
    `
    expect(await detail(event.id)).toMatchObject({
      applicationsOpen: true,
      registrationLaunchedAt: expect.any(String),
      registrationLaunchBackfilled: true,
    })

    await prisma.event.update({
      where: { id: event.id },
      data: { registrationLaunchedAt: new Date("2099-01-01") },
    })
    expect(await detail(event.id)).toMatchObject({ registrationLaunchBackfilled: false })
  })

  const publicStatuses = async (token: string) =>
    Promise.all(
      ["", "/page", "/photo"].map(
        async (suffix) => (await fetch(api(`/public/events/${token}${suffix}`))).status,
      ),
    )

  const catalogHas = async (token: string) => {
    const catalog = (await (await fetch(api("/public/catalog"))).json()) as {
      events: { publicToken: string }[]
    }
    return catalog.events.some((event) => event.publicToken === token)
  }

  const apply = (token: string, termId: string) =>
    fetch(api(`/public/events/${token}/applications`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: `${randomUUID()}@example.com`,
        consent: true,
        participants: [
          {
            firstName: "Test",
            lastName: "Launch",
            birthDate: "2014-05-18",
            gender: "FEMALE",
            termIds: [termId],
          },
        ],
      }),
    })

  const makeDue = (id: string) =>
    prisma.event.update({
      where: { id },
      data: { scheduledRegistrationAt: new Date(Date.now() - 60_000) },
    })

  it("keeps ready events private until manual launch and rejects changes afterward", async () => {
    const { id, publicToken, termId } = await fixture()
    expect(await detail(id)).toMatchObject({
      missing: [],
      applicationsOpen: false,
      registrationLaunchedAt: null,
    })
    expect(await publicStatuses(publicToken)).toEqual([404, 404, 404])
    expect(await catalogHas(publicToken)).toBe(false)
    expect((await apply(publicToken, termId)).status).toBe(404)
    expect((await launch(id, "")).status).toBe(401)
    expect((await launch(id, foreign)).status).toBe(403)

    const result = await launch(id)
    expect(result.status).toBe(200)
    expect(await result.json()).toMatchObject({
      applicationsOpen: true,
      registrationLaunchedAt: expect.any(String),
    })
    expect(await publicStatuses(publicToken)).toEqual([200, 200, 200])
    expect(await catalogHas(publicToken)).toBe(true)
    expect((await apply(publicToken, termId)).status).toBe(201)
    expect((await schedule(id, FUTURE_WALL_TIME)).status).toBe(409)
    expect((await schedule(id, null)).status).toBe(409)
  })

  it("accepts a future Prague time before the requirements are met, and allows editing and cancellation", async () => {
    const { id, publicToken } = await fixture({ hasRoom: false })
    expect((await launch(id)).status).toBe(409)
    expect((await schedule(id, FUTURE_WALL_TIME, foreign)).status).toBe(403)
    const past = await schedule(id, "2020-01-01T10:00")
    expect(past.status).toBe(400)
    expect(await past.json()).toMatchObject({ code: "REGISTRATION_TIME_IN_PAST" })

    const scheduled = await schedule(id, FUTURE_WALL_TIME)
    expect(scheduled.status).toBe(200)
    expect(await scheduled.json()).toMatchObject({
      scheduledRegistrationAt: "2099-06-01T07:00:00.000Z",
      applicationsOpen: false,
    })
    const adjusted = await schedule(id, ADJUSTED_WALL_TIME)
    expect(adjusted.status).toBe(200)
    expect(await adjusted.json()).toMatchObject({
      scheduledRegistrationAt: "2099-06-01T08:30:00.000Z",
    })
    const cancelled = await schedule(id, null)
    expect(cancelled.status).toBe(200)
    expect(await cancelled.json()).toMatchObject({
      scheduledRegistrationAt: null,
      registrationOverdue: false,
    })
    expect(await publicStatuses(publicToken)).toEqual([404, 404, 404])
  })

  it("launches a due, ready event without any organizer or participant request", async () => {
    const { id } = await fixture()
    expect((await schedule(id, FUTURE_WALL_TIME)).status).toBe(200)
    await makeDue(id)
    const deadline = Date.now() + 10_000
    let row = await prisma.event.findUniqueOrThrow({ where: { id } })
    while (!row.registrationLaunchedAt && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 100))
      row = await prisma.event.findUniqueOrThrow({ where: { id } })
    }
    expect(row.registrationLaunchedAt).toBeInstanceOf(Date)
    expect(row.scheduledRegistrationAt).toBeNull()
  }, 15_000)

  it("launches a missed schedule as soon as capacity is added and restores the same link after a later room removal", async () => {
    const { id, publicToken, termId } = await fixture({ hasRoom: false })
    expect((await schedule(id, FUTURE_WALL_TIME)).status).toBe(200)
    await makeDue(id)
    expect(await detail(id)).toMatchObject({
      registrationOverdue: true,
      missing: ["ROOM"],
      applicationsOpen: false,
    })
    expect(await publicStatuses(publicToken)).toEqual([404, 404, 404])

    const rooms = `/terms/${termId}/rooms`
    const room = { name: "Room", capacity: 4, gender: "FEMALE" }
    expect((await request(id, rooms, "POST", room)).status).toBe(204)
    expect(await publicStatuses(publicToken)).toEqual([200, 200, 200])
    const launchedAt: unknown = (await detail(id)).registrationLaunchedAt
    const savedRoom = await prisma.room.findFirstOrThrow({ where: { termId } })
    expect((await request(id, `${rooms}/${savedRoom.id}`, "DELETE")).status).toBe(204)
    expect(await publicStatuses(publicToken)).toEqual([404, 404, 404])
    expect((await request(id, rooms, "POST", room)).status).toBe(204)
    expect(await detail(id)).toMatchObject({
      applicationsOpen: true,
      registrationLaunchedAt: launchedAt,
    })
  })

  it("waits while all terms have started, then opens and automatically restores the link when an upcoming term is available", async () => {
    const { id, publicToken, termId } = await fixture({ started: true })
    expect((await launch(id)).status).toBe(409)
    expect((await schedule(id, FUTURE_WALL_TIME)).status).toBe(200)
    await makeDue(id)
    expect(await detail(id)).toMatchObject({
      registrationOverdue: true,
      allTermsStarted: true,
      registrationLaunchedAt: null,
    })
    expect((await schedule(id, ADJUSTED_WALL_TIME)).status).toBe(200)
    await makeDue(id)
    expect((await schedule(id, null)).status).toBe(200)
    expect((await schedule(id, FUTURE_WALL_TIME)).status).toBe(200)
    await makeDue(id)

    const createUpcomingTerm = ({
      number,
      startsOn,
      endsOn,
    }: {
      number: number
      startsOn: string
      endsOn: string
    }) =>
      prisma.term.create({
        data: {
          organizationId,
          eventId: id,
          number,
          priceCzk: 1000,
          startsOn: new Date(startsOn),
          endsOn: new Date(endsOn),
          rooms: { create: { organizationId, name: "Room", capacity: 4, gender: "FEMALE" } },
        },
      })
    const upcoming = await createUpcomingTerm({
      number: 2,
      startsOn: "2099-07-01",
      endsOn: "2099-07-07",
    })
    expect(await publicStatuses(publicToken)).toEqual([200, 200, 200])

    await prisma.term.update({
      where: { id: upcoming.id },
      data: { startsOn: new Date("2020-07-08") },
    })
    expect(await detail(id)).toMatchObject({
      allTermsStarted: true,
      applicationsOpen: false,
      registrationLaunchedAt: expect.any(String),
    })
    expect(await publicStatuses(publicToken)).toEqual([404, 404, 404])

    await createUpcomingTerm({ number: 3, startsOn: "2099-07-10", endsOn: "2099-07-17" })
    expect(await publicStatuses(publicToken)).toEqual([200, 200, 200])
    expect((await apply(publicToken, termId)).status).toBe(409)
  })
})
