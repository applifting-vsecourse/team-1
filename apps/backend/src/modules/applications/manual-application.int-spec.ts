import { PrismaService } from "@/core/prisma/prisma.service"
import { computeOverviewPaymentDeadline } from "@/modules/applications/domain/payment-deadline"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import {
  api,
  connectTestPrisma,
  resetAndSeed,
  signIn,
  waitForBlockedQuery,
} from "@/test/integration/test-api"

type Created = { applicationId: string; number: number }

describe("organizer adds an application (US-83)", () => {
  let prisma: PrismaService
  let eventId: string
  let termIds: string[]
  let cookie: string
  let foreignCookie: string
  let participantCookie: string
  let organizerId: string
  let counter = 0

  const input = (status: "CONFIRMED" | "WAITLISTED", override: object = {}): object => ({
    firstName: "Manual",
    lastName: `Participant${++counter}`,
    birthDate: "2000-05-15",
    gender: "FEMALE",
    email: `manual-${counter}@example.com`,
    phone: "+420 777 123 456",
    consent: true,
    terms: [
      { termId: termIds[0], status },
      { termId: termIds[1], status: "WAITLISTED" },
    ],
    ...override,
  })

  const create = (body: object, auth: string | null = cookie): Promise<Response> =>
    fetch(api(`/organizer/events/${eventId}/applications`), {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(auth ? { Cookie: auth } : {}) },
      body: JSON.stringify(body),
    })

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    cookie = await signIn("organizator@example.com", "password1")
    foreignCookie = await signIn("organizator2@example.com", "password2")
    participantCookie = await signIn("ucastnik@example.com", "password4")
    const organizer = await prisma.user.findUniqueOrThrow({
      where: { email: "organizator@example.com" },
      include: { memberships: true },
    })
    organizerId = organizer.id
    const organizationId = organizer.memberships[0].organizationId
    // Both payment periods must fit before the term, or the same cap hides a stale period.
    const today = todayInPrague(new Date())
    const inDays = (days: number): Date => new Date(today.getTime() + days * 86_400_000)
    const event = await prisma.event.create({
      data: {
        organizationId,
        name: "Manual event",
        publicToken: "us-83-event",
        terms: {
          create: ["First", "Second"].map((name, index) => ({
            organizationId,
            name,
            number: index + 1,
            startsOn: inDays(30 + index),
            endsOn: inDays(31 + index),
            priceCzk: index === 0 ? 4900 : 5600,
            rooms: { create: [{ organizationId, name: "A", capacity: 1, gender: "FEMALE" }] },
          })),
        },
      },
      include: { terms: { orderBy: { number: "asc" } } },
    })
    eventId = event.id
    termIds = event.terms.map((term) => term.id)
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("requires an organizer who belongs to the event organization", async () => {
    const body = input("CONFIRMED")
    expect((await create(body, null)).status).toBe(401)
    expect((await create(body, participantCookie)).status).toBe(403)
    expect((await create(body, foreignCookie)).status).toBe(403)
  })

  it("validates and stores optional pronouns when the organizer creates an application", async () => {
    expect((await create(input("WAITLISTED", { pronouns: "x".repeat(101) }))).status).toBe(400)
    for (const [pronouns, expected] of [
      ["  they/them  ", "they/them"],
      ["   ", null],
    ] as const) {
      const response = await create(input("WAITLISTED", { pronouns }))
      expect(response.status).toBe(201)
      const { applicationId } = (await response.json()) as Created
      expect(
        await prisma.application.findUniqueOrThrow({ where: { id: applicationId } }),
      ).toMatchObject({ pronouns: expected })
    }
  })

  it("validates consent, birth date and term choices", async () => {
    expect((await create(input("CONFIRMED", { consent: false }))).status).toBe(400)
    expect((await create(input("CONFIRMED", { birthDate: "2000-02-30" }))).status).toBe(400)
    expect(
      (await create(input("CONFIRMED", { terms: [{ termId: "foreign", status: "CONFIRMED" }] })))
        .status,
    ).toBe(400)
    expect((await create(input("CONFIRMED", { terms: [] }))).status).toBe(400)
    expect(
      (
        await create(
          input("CONFIRMED", {
            terms: [
              { termId: termIds[0], status: "CONFIRMED" },
              { termId: termIds[0], status: "WAITLISTED" },
            ],
          }),
        )
      ).status,
    ).toBe(400)
  })

  it.each(["abc", "+420 777 abc", "123 456", "+", "123454623123121221212121212112", "+-+-+-+"])(
    "rejects the phone %j with INVALID_PHONE and stores nothing",
    async (phone) => {
      const body = input("WAITLISTED", { phone }) as { email: string }
      const response = await create(body)
      expect(response.status).toBe(400)
      expect(await response.json()).toMatchObject({ code: "INVALID_PHONE" })
      expect(await prisma.application.count({ where: { email: body.email } })).toBe(0)
      expect(await prisma.user.findUnique({ where: { email: body.email } })).toBeNull()
    },
  )

  it("rejects a phone that is not text", async () => {
    expect((await create(input("WAITLISTED", { phone: 777123456 }))).status).toBe(400)
    expect((await create(input("WAITLISTED", { phone: "1".repeat(41) }))).status).toBe(400)
  })

  it("keeps the phone optional: an empty, null or missing phone is stored as null", async () => {
    for (const override of [
      { phone: "" },
      { phone: "  " },
      { phone: null },
      { phone: undefined },
    ]) {
      const response = await create(input("WAITLISTED", override))
      expect(response.status).toBe(201)
      const created = (await response.json()) as Created
      expect(
        (await prisma.application.findUniqueOrThrow({ where: { id: created.applicationId } }))
          .phone,
      ).toBeNull()
    }
  })

  it("stores the request for individual accommodation like the public form does (#518)", async () => {
    const stored = async (override: object) => {
      const response = await create(input("WAITLISTED", override))
      expect(response.status).toBe(201)
      const created = (await response.json()) as Created
      return prisma.application.findUniqueOrThrow({
        where: { id: created.applicationId },
        select: { individualAccommodation: true, accommodationRequest: true },
      })
    }
    expect(
      await stored({ individualAccommodation: true, accommodationRequest: "  Ground floor. " }),
    ).toEqual({ individualAccommodation: true, accommodationRequest: "Ground floor." })
    expect(await stored({ individualAccommodation: true, accommodationRequest: "  " })).toEqual({
      individualAccommodation: true,
      accommodationRequest: null,
    })
    // The note belongs to the request: without it none is kept.
    expect(await stored({ accommodationRequest: "Not asked" })).toEqual({
      individualAccommodation: false,
      accommodationRequest: null,
    })
    expect(await stored({})).toEqual({
      individualAccommodation: false,
      accommodationRequest: null,
    })
  })

  it("rejects an invalid request for individual accommodation and stores nothing (#518)", async () => {
    for (const invalid of [
      { individualAccommodation: "yes" },
      { individualAccommodation: true, accommodationRequest: "x".repeat(2001) },
    ]) {
      const body = input("WAITLISTED", invalid) as { email: string }
      expect((await create(body)).status).toBe(400)
      expect(await prisma.application.count({ where: { email: body.email } })).toBe(0)
    }
  })

  it("creates an application only for the second term without enrolling in the first", async () => {
    const response = await create(
      input("CONFIRMED", { terms: [{ termId: termIds[1], status: "CONFIRMED" }] }),
    )
    expect(response.status).toBe(201)
    const created = (await response.json()) as Created
    const application = await prisma.application.findUniqueOrThrow({
      where: { id: created.applicationId },
      include: { terms: { include: { statusChanges: true } } },
    })
    expect(application.terms).toHaveLength(1)
    expect(application.terms[0]).toMatchObject({
      termId: termIds[1],
      status: "CONFIRMED",
      priceCzk: 5600,
      statusChanges: [expect.objectContaining({ changedById: organizerId })],
    })
    const history = await fetch(api(`/organizer/applications/${created.applicationId}/terms`), {
      headers: { Cookie: cookie },
    })
    expect(await history.json()).toEqual([
      expect.objectContaining({ termId: termIds[1], status: "CONFIRMED" }),
    ])
  })

  it("stores the selected statuses, phone and organizer creation history, and gives the applicant an account", async () => {
    const body = input("CONFIRMED")
    const response = await create(body)
    expect(response.status).toBe(201)
    const created = (await response.json()) as Created
    const application = await prisma.application.findUniqueOrThrow({
      where: { id: created.applicationId },
      include: {
        user: true,
        terms: { orderBy: { term: { number: "asc" } }, include: { statusChanges: true } },
      },
    })
    expect(application.phone).toBe("+420777123456")
    expect(application.user?.mustSetPassword).toBe(true)
    expect(application.terms.map((term) => [term.status, term.priceCzk])).toEqual([
      ["CONFIRMED", 4900],
      ["WAITLISTED", 5600],
    ])
    expect(
      application.terms.every((term) => term.statusChanges[0]?.changedById === organizerId),
    ).toBe(true)
    const history = await fetch(api(`/organizer/applications/${created.applicationId}/terms`), {
      headers: { Cookie: cookie },
    })
    expect(((await history.json()) as { history: { kind: string }[] }[])[0].history[0].kind).toBe(
      "CREATED_BY_ORGANIZER",
    )
    const audit = await fetch(api(`/organizer/applications/${created.applicationId}/history`), {
      headers: { Cookie: cookie },
    })
    const organizer = await prisma.user.findUniqueOrThrow({ where: { id: organizerId } })
    expect(audit.status).toBe(200)
    expect(await audit.json()).toEqual({
      total: 1,
      items: [
        {
          id: "created",
          kind: "APPLICATION_CREATED",
          createdByOrganizer: true,
          author: organizer.name,
          at: application.terms[0].statusChanges[0].createdAt.toISOString(),
        },
      ],
    })
  })

  it("requires conscious confirmation over capacity and permits choosing waitlist instead", async () => {
    const over = input("CONFIRMED")
    const rejected = await create(over)
    expect(rejected.status).toBe(409)
    expect(((await rejected.json()) as { code: string }).code).toBe("CAPACITY_EXCEEDED")
    const email = (over as { email: string }).email
    expect(await prisma.user.findUnique({ where: { email } })).toBeNull()
    expect(await prisma.application.count({ where: { email } })).toBe(0)
    // The rejected contact can still submit a waitlisted application and receive access.
    expect(
      (
        await create({
          ...over,
          terms: termIds.map((termId) => ({ termId, status: "WAITLISTED" })),
        })
      ).status,
    ).toBe(201)
    expect((await create(input("WAITLISTED"))).status).toBe(201)
    expect((await create(input("CONFIRMED", { confirmOverCapacity: true }))).status).toBe(201)
  })

  it("rejects the same participant on the same term", async () => {
    const first = input("WAITLISTED") as Record<string, unknown>
    expect((await create(first)).status).toBe(201)
    const duplicate = { ...first, email: "another@example.com" }
    expect((await create(duplicate)).status).toBe(409)
  })

  it("rejects a term that is already over and sends nothing", async () => {
    const [first] = termIds
    const term = await prisma.term.findUniqueOrThrow({ where: { id: first } })
    const body = input("WAITLISTED") as Record<string, unknown>
    try {
      await prisma.term.update({
        where: { id: first },
        data: { startsOn: new Date("2020-07-01"), endsOn: new Date("2020-07-08") },
      })
      const response = await create(body)
      expect(response.status).toBe(409)
      expect(await response.json()).toMatchObject({ code: "TERM_ENDED" })
      expect(await prisma.application.count({ where: { email: body.email as string } })).toBe(0)
      expect(await prisma.user.count({ where: { email: body.email as string } })).toBe(0)
    } finally {
      await prisma.term.update({
        where: { id: first },
        data: { startsOn: term.startsOn, endsOn: term.endsOn },
      })
    }
  })

  async function createWhileChangingPaymentPeriod(): Promise<{
    applicationId: string
    changedAt: Date
  }> {
    let creation!: Promise<Response>
    const changedAt = await prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM event WHERE id = ${eventId} FOR UPDATE`
        const [{ pid }] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`
        creation = create(input("CONFIRMED", { confirmOverCapacity: true }))
        await waitForBlockedQuery(prisma, pid, 'SELECT "evaluationMode" FROM event')

        const changedAt = new Date()
        await tx.event.update({
          where: { id: eventId },
          data: {
            paymentPeriodDays: 20,
            paymentPeriodChanges: { create: { previousDays: 10, changedAt } },
          },
        })
        return changedAt
      },
      { timeout: 10_000 },
    )

    const response = await creation
    expect(response.status).toBe(201)
    const { applicationId } = (await response.json()) as Created
    return { applicationId, changedAt }
  }

  it("uses the new period when manual confirmation waits for the event lock", async () => {
    const { applicationId, changedAt, payload } = await prisma.$transaction(
      async (tx) => {
        // Hold the new account's magic link write so delivery cannot clear the queued payload yet.
        await tx.$executeRaw`LOCK TABLE verification IN SHARE MODE`
        const created = await createWhileChangingPaymentPeriod()
        const { payload } = await tx.emailJob.findFirstOrThrow({
          where: { applicationId: created.applicationId, template: "SUBMISSION_CONFIRMATION" },
          select: { payload: true },
        })
        return { ...created, payload }
      },
      { timeout: 15_000 },
    )
    const confirmedTerm = await prisma.applicationTerm.findFirstOrThrow({
      where: { applicationId, termId: termIds[0] },
      include: { term: true, statusChanges: true },
    })
    expect(confirmedTerm.statusChanges[0].createdAt.getTime()).toBeGreaterThanOrEqual(
      changedAt.getTime(),
    )
    expect(confirmedTerm.statusChanges[0].createdAt).toEqual(confirmedTerm.evaluatedAt)

    const overview = await fetch(api(`/organizer/events/${eventId}/payments`), {
      headers: { Cookie: cookie },
    })
    expect(overview.status).toBe(200)
    const expected = computeOverviewPaymentDeadline({
      confirmedAt: confirmedTerm.evaluatedAt!,
      paymentPeriodStartedAt: null,
      startsOn: confirmedTerm.term.startsOn,
      paymentPeriod: { days: 20, changes: [] },
    })
    expect(await overview.json()).toMatchObject({
      entries: expect.arrayContaining([
        expect.objectContaining({ applicationId, paymentDueAt: expected.toISOString() }),
      ]),
    })
    expect(payload).toMatchObject({
      data: {
        applications: [
          {
            terms: [
              { status: "CONFIRMED", paymentDeadline: expected.toISOString() },
              { status: "WAITLISTED", paymentDeadline: null },
            ],
          },
        ],
      },
    })
  })
})
