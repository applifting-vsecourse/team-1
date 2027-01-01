import { randomUUID } from "node:crypto"
import { PrismaService } from "@/core/prisma/prisma.service"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

const FUTURE_WALL_TIME = "2099-06-01T09:00"
const ADJUSTED_WALL_TIME = "2099-06-01T10:30"
/** `FUTURE_WALL_TIME` as the API returns it: what a dialog opened on that schedule sends back. */
const FUTURE_INSTANT = "2099-06-01T07:00:00.000Z"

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

  const catalogEntry = async (token: string) => {
    const catalog = (await (await fetch(api("/public/catalog"))).json()) as {
      events: { publicToken: string; isOpenForApplications: boolean }[]
    }
    return catalog.events.find((event) => event.publicToken === token)
  }

  const apply = (token: string, termId: string, email = `${randomUUID()}@example.com`) =>
    fetch(api(`/public/events/${token}/applications`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        consent: true,
        participants: [
          {
            firstName: "Test",
            lastName: email,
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
    expect(await catalogEntry(publicToken)).toBeUndefined()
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
    expect(await catalogEntry(publicToken)).toMatchObject({ isOpenForApplications: true })
    expect((await apply(publicToken, termId)).status).toBe(201)
    expect((await schedule(id, FUTURE_WALL_TIME)).status).toBe(409)
    expect((await schedule(id, null)).status).toBe(409)
  })

  const setPause = (id: string, body: object, cookie = organizer) =>
    request(id, "/registration-pause", "PUT", body, cookie)

  it("pauses and resumes public submissions while keeping metadata private and existing applications intact", async () => {
    const { id, publicToken, termId } = await fixture()
    const organizerUser = await prisma.user.findUniqueOrThrow({
      where: { email: "organizator@example.com" },
      select: { name: true },
    })
    expect((await setPause(id, { isPaused: true }, "")).status).toBe(401)
    expect((await setPause(id, { isPaused: true }, foreign)).status).toBe(403)
    const participant = await signIn("ucastnik@example.com", "password4")
    expect((await setPause(id, { isPaused: true }, participant)).status).toBe(403)
    const beforeLaunch = await setPause(id, { isPaused: true })
    expect(beforeLaunch.status).toBe(409)
    expect(await beforeLaunch.json()).toMatchObject({ code: "REGISTRATION_NOT_LAUNCHED" })

    expect((await launch(id)).status).toBe(200)
    expect((await setPause(id, { isPaused: "true" })).status).toBe(400)
    expect((await setPause(id, { isPaused: true, note: "x".repeat(501) })).status).toBe(400)
    expect((await apply(publicToken, termId)).status).toBe(201)
    const readApplications = () =>
      prisma.application.findMany({ where: { eventId: id }, include: { terms: true } })
    const existing = await readApplications()
    expect(existing).toHaveLength(1)

    const note = "Temporary accommodation outage"
    expect((await setPause(id, { isPaused: true, note: `  ${note}  ` })).status).toBe(204)
    const pauseDetails = await detail(id)
    expect(pauseDetails).toMatchObject({
      applicationsOpen: true,
      registrationPaused: true,
      registrationPausedAt: expect.any(String),
      registrationPausedByName: organizerUser.name,
      registrationPauseNote: note,
    })
    expect((await setPause(id, { isPaused: true })).status).toBe(204)
    expect(await detail(id)).toMatchObject(pauseDetails)

    for (const suffix of ["", "/page"]) {
      const response = await fetch(api(`/public/events/${publicToken}${suffix}`))
      expect(response.status).toBe(200)
      const payload: unknown = await response.json()
      expect(payload).toMatchObject({ registrationPaused: true })
      expect(payload).not.toHaveProperty("registrationPauseNote")
      expect(payload).not.toHaveProperty("registrationPausedAt")
      expect(payload).not.toHaveProperty("registrationPausedByName")
      expect(JSON.stringify(payload)).not.toContain(note)
    }
    expect(await catalogEntry(publicToken)).toMatchObject({ isOpenForApplications: false })

    const email = "registration-pause-retry@example.com"
    const blocked = await apply(publicToken, termId, email)
    expect(blocked.status).toBe(409)
    expect(await blocked.json()).toMatchObject({ code: "REGISTRATION_PAUSED" })
    expect(await prisma.user.count({ where: { email } })).toBe(0)
    expect(await readApplications()).toEqual(existing)

    expect((await setPause(id, { isPaused: false })).status).toBe(204)
    expect(await detail(id)).toMatchObject({
      applicationsOpen: true,
      registrationPaused: false,
      registrationPausedAt: null,
      registrationPausedByName: null,
      registrationPauseNote: null,
    })
    expect(await readApplications()).toEqual(existing)
    expect(await catalogEntry(publicToken)).toMatchObject({ isOpenForApplications: true })
    expect((await apply(publicToken, termId, email)).status).toBe(201)
  })

  it("returns not found when a paused event no longer meets the public link requirements", async () => {
    const { id, publicToken, termId } = await fixture()
    expect((await launch(id)).status).toBe(200)
    expect((await setPause(id, { isPaused: true })).status).toBe(204)
    await prisma.room.deleteMany({ where: { termId } })

    expect(await publicStatuses(publicToken)).toEqual([404, 404, 404])
    const response = await apply(publicToken, termId)
    expect(response.status).toBe(404)
    expect(await response.json()).toMatchObject({ code: "NOT_FOUND" })
  })

  it("rejects a submission whose event is paused while it waits for the event lock", async () => {
    const { id, publicToken, termId } = await fixture()
    expect((await launch(id)).status).toBe(200)
    let submission: Promise<Response> | undefined

    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM event WHERE id = ${id} FOR UPDATE`
      submission = apply(publicToken, termId)
      for (let attempt = 0; attempt < 100; attempt++) {
        const [row] = await prisma.$queryRaw<{ waiting: boolean }[]>`
          SELECT EXISTS (
            SELECT 1 FROM pg_stat_activity
            WHERE datname = current_database() AND wait_event_type = 'Lock'
              AND query LIKE '%FROM event WHERE id = %FOR UPDATE%'
          ) AS waiting`
        if (row.waiting) {
          await tx.event.update({ where: { id }, data: { registrationPausedAt: new Date() } })
          return
        }
        await new Promise((resolve) => setTimeout(resolve, 25))
      }
      throw new Error("The new submission did not reach the event lock")
    })

    const blocked = await submission!
    expect(blocked.status).toBe(409)
    expect(await blocked.json()).toMatchObject({ code: "REGISTRATION_PAUSED" })
    expect(await prisma.application.count({ where: { eventId: id } })).toBe(0)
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

  it("lets a term before the scheduled launch in only together with a new launch time", async () => {
    const { id } = await fixture({ hasRoom: false })
    expect((await schedule(id, FUTURE_WALL_TIME)).status).toBe(200)
    const late = await schedule(id, "2099-07-01T00:00")
    expect(await late.json()).toMatchObject({ code: "REGISTRATION_AFTER_TERM_START" })

    const term = { startsOn: "2099-05-10", endsOn: "2099-05-17", priceCzk: 1000 }
    const add = (registrationAt?: string) =>
      request(id, "/terms", "POST", {
        ...term,
        registrationAt,
        previousRegistrationAt: FUTURE_INSTANT,
      })
    const rejected = await add()
    expect(rejected.status).toBe(400)
    expect(await rejected.json()).toMatchObject({ code: "REGISTRATION_AFTER_TERM_START" })
    expect((await add("2099-05-10T09:00")).status).toBe(400)
    expect(await prisma.term.count({ where: { eventId: id } })).toBe(1)

    expect((await add("2099-05-09T09:00")).status).toBe(201)
    // The public link was already out with the old time, so it says that the time moved.
    expect(await detail(id)).toMatchObject({
      scheduledRegistrationAt: "2099-05-09T07:00:00.000Z",
      registrationScheduleChanged: true,
    })
  })

  it("forces the new launch time on a series, a duplicate and a move to an earlier day", async () => {
    const { id, termId } = await fixture({ hasRoom: false })
    expect((await schedule(id, FUTURE_WALL_TIME)).status).toBe(200)
    const term = (startsOn: string) => ({ startsOn, endsOn: startsOn, priceCzk: 1000 })
    const paths = [
      {
        path: "/terms/series",
        method: "POST",
        body: { terms: [term("2099-05-20"), term("2099-05-10")] },
        nearest: "2099-05-10",
      },
      {
        path: `/terms/${termId}/duplicate`,
        method: "POST",
        body: term("2099-05-05"),
        nearest: "2099-05-05",
      },
      {
        path: `/terms/${termId}`,
        method: "PATCH",
        body: term("2099-05-02"),
        nearest: "2099-05-02",
      },
    ]

    for (const { path, method, body, nearest } of paths) {
      const previousRegistrationAt: unknown = (await detail(id)).scheduledRegistrationAt
      const send = (registrationAt?: string) =>
        request(id, path, method, { ...body, registrationAt, previousRegistrationAt })
      const count = await prisma.term.count({ where: { eventId: id } })
      for (const registrationAt of [undefined, `${nearest}T09:00`]) {
        const rejected = await send(registrationAt)
        expect(await rejected.json()).toMatchObject({ code: "REGISTRATION_AFTER_TERM_START" })
      }
      expect(await prisma.term.count({ where: { eventId: id } })).toBe(count)

      const dayBefore = new Date(Date.parse(nearest) - 86_400_000).toISOString().slice(0, 10)
      expect((await send(`${dayBefore}T09:00`)).ok).toBe(true)
      expect((await detail(id)).scheduledRegistrationAt).toBe(`${dayBefore}T07:00:00.000Z`)
    }
  })

  it("forces the new launch time when a term that had begun moves back to the future", async () => {
    const { id, termId } = await fixture({ hasRoom: false, started: true })
    expect((await schedule(id, FUTURE_WALL_TIME)).status).toBe(200)
    const move = (registrationAt?: string) =>
      request(id, `/terms/${termId}`, "PATCH", {
        startsOn: "2099-05-10",
        endsOn: "2099-05-17",
        priceCzk: 1000,
        registrationAt,
        previousRegistrationAt: FUTURE_INSTANT,
      })
    const rejected = await move()
    expect(await rejected.json()).toMatchObject({ code: "REGISTRATION_AFTER_TERM_START" })

    expect((await move("2099-05-09T09:00")).status).toBe(200)
    expect(await detail(id)).toMatchObject({ scheduledRegistrationAt: "2099-05-09T07:00:00.000Z" })
  })

  it("refuses the whole term when the schedule was cancelled meanwhile", async () => {
    const { id } = await fixture({ hasRoom: false })
    expect((await schedule(id, FUTURE_WALL_TIME)).status).toBe(200)
    const add = () =>
      request(id, "/terms", "POST", {
        startsOn: "2099-05-10",
        endsOn: "2099-05-17",
        priceCzk: 1000,
        registrationAt: "2099-05-09T09:00",
        previousRegistrationAt: FUTURE_INSTANT,
      })
    // The organizer's step two races a colleague cancelling the schedule; the lock orders them.
    const [added, cancelled] = await Promise.all([add(), schedule(id, null)])
    expect(cancelled.status).toBe(200)
    if (added.status !== 201) {
      expect(await added.json()).toMatchObject({ code: "REGISTRATION_SCHEDULE_CHANGED" })
    }
    expect(await prisma.term.count({ where: { eventId: id } })).toBe(added.status === 201 ? 2 : 1)

    const late = await add()
    expect(late.status).toBe(409)
    expect(await late.json()).toMatchObject({ code: "REGISTRATION_SCHEDULE_CHANGED" })
  })

  it.each(["add", "series", "duplicate", "move"])(
    "never overwrites a schedule somebody else changed while a term was being written: %s",
    async (way) => {
      const { id, termId } = await fixture({ hasRoom: false })
      const term = { startsOn: "2099-05-10", endsOn: "2099-05-17", priceCzk: 1000 }
      const chosen = {
        registrationAt: "2099-05-09T09:00",
        previousRegistrationAt: FUTURE_INSTANT,
      }
      const write = (launchFields: object) => {
        if (way === "series") {
          return request(id, "/terms/series", "POST", { terms: [term], ...launchFields })
        }
        const path = { add: "/terms", duplicate: `/terms/${termId}/duplicate` }[way]
        return request(id, path ?? `/terms/${termId}`, path ? "POST" : "PATCH", {
          ...term,
          ...launchFields,
        })
      }
      const state = () =>
        Promise.all([
          prisma.term.findMany({ where: { eventId: id }, orderBy: { number: "asc" } }),
          prisma.event.findUniqueOrThrow({
            where: { id },
            select: { scheduledRegistrationAt: true, registrationLaunchedAt: true },
          }),
        ])
      const expectRejected = async (code: string) => {
        const before = await state()
        const response = await write(chosen)
        expect(response.status).toBe(409)
        expect(await response.json()).toMatchObject({ code })
        expect(await state()).toEqual(before)
      }

      expect((await schedule(id, FUTURE_WALL_TIME)).status).toBe(200)
      expect((await write({ registrationAt: chosen.registrationAt })).status).toBe(400)
      // Moved, and still after the new start, so the term would ask for a new time either way.
      expect((await schedule(id, "2099-05-20T14:30")).status).toBe(200)
      await expectRejected("REGISTRATION_SCHEDULE_CHANGED")
      expect((await schedule(id, null)).status).toBe(200)
      await expectRejected("REGISTRATION_SCHEDULE_CHANGED")
      await prisma.event.update({ where: { id }, data: { registrationLaunchedAt: new Date() } })
      await expectRejected("REGISTRATION_ALREADY_LAUNCHED")
    },
  )

  it("keeps the same ready link readable through schedule changes but accepts submissions only after launch", async () => {
    const { id, publicToken, termId } = await fixture()
    const preview = async (): Promise<unknown> =>
      (await fetch(api(`/public/events/${publicToken}`))).json()
    expect((await schedule(id, null)).status).toBe(200)
    expect(await publicStatuses(publicToken)).toEqual([404, 404, 404])

    expect((await schedule(id, FUTURE_WALL_TIME)).status).toBe(200)
    expect(await publicStatuses(publicToken)).toEqual([200, 200, 200])
    expect(await preview()).toMatchObject({
      scheduledRegistrationAt: "2099-06-01T07:00:00.000Z",
      registrationScheduleChanged: false,
      registrationLaunchedAt: null,
    })
    expect(await catalogEntry(publicToken)).toBeUndefined()
    expect((await apply(publicToken, termId)).status).toBe(404)

    expect((await schedule(id, ADJUSTED_WALL_TIME)).status).toBe(200)
    expect(await (await fetch(api(`/public/events/${publicToken}/page`))).json()).toMatchObject({
      scheduledRegistrationAt: "2099-06-01T08:30:00.000Z",
      registrationScheduleChanged: true,
      registrationLaunchedAt: null,
    })
    expect((await schedule(id, null)).status).toBe(200)
    expect(await detail(id)).toMatchObject({
      publicToken,
      registrationScheduleChanged: true,
      applicationsOpen: false,
    })
    expect(await preview()).toMatchObject({
      scheduledRegistrationAt: null,
      registrationScheduleChanged: true,
      registrationLaunchedAt: null,
    })
    expect((await apply(publicToken, termId)).status).toBe(404)
    expect(await prisma.application.count({ where: { eventId: id } })).toBe(0)

    expect((await launch(id)).status).toBe(200)
    expect(await preview()).toMatchObject({
      registrationLaunchedAt: expect.any(String),
      registrationScheduleChanged: false,
    })
    expect((await apply(publicToken, termId)).status).toBe(201)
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
