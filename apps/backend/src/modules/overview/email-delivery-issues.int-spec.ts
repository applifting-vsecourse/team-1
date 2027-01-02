import { EMAIL_JOB_OUTDATED } from "@/core/email/queue/email-job.repository"
import { PrismaService } from "@/core/prisma/prisma.service"
import { Prisma } from "@/generated/prisma/client"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

const path = "/attention/email-delivery-issues"

describe("organizer email delivery issues (US-857)", () => {
  const dayMs = 24 * 60 * 60 * 1000
  let returnedAt: Date
  let recentAttempt: Date
  let nearCutoffAttempt: Date
  let prisma: PrismaService
  let cookie: string
  let eventId: string
  let foreignEventId: string
  let applicationId: string

  const get = (suffix = path, session = cookie, id = eventId): Promise<Response> =>
    fetch(api(`/organizer/events/${id}${suffix}`), { headers: { Cookie: session } })

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    cookie = await signIn("organizator@example.com", "password1")
    const ownEvent = await prisma.event.findUniqueOrThrow({
      where: { publicToken: "demo-letni-kemp-2027" },
    })
    const foreign = await prisma.application.findFirstOrThrow({
      where: { organizationId: { not: ownEvent.organizationId } },
    })
    const own = await prisma.application.findFirstOrThrow({ where: { eventId: ownEvent.id } })
    eventId = own.eventId
    applicationId = own.id
    foreignEventId = foreign.eventId

    const jobFor = (
      application: typeof own,
    ): Omit<Prisma.EmailJobCreateManyInput, "dedupeKey"> => ({
      organizationId: application.organizationId,
      eventId: application.eventId,
      applicationId: application.id,
      recipient: application.email,
      locale: application.locale,
      template: "APPLICATION_CHANGE" as const,
    })

    const now = Date.now()
    const hourMs = 60 * 60 * 1000
    returnedAt = new Date(now - 2 * dayMs)
    recentAttempt = new Date(now - dayMs)
    nearCutoffAttempt = new Date(now - 30 * dayMs + hourMs)
    const expiredAttempt = new Date(now - 30 * dayMs - hourMs)
    await prisma.emailJob.createMany({
      data: [
        {
          ...jobFor(own),
          recipient: "snapshot@example.com",
          dedupeKey: "test-failed",
          status: "FAILED",
          payload: { data: { kind: "CONFIRMED", accessToken: "private" } },
          createdAt: expiredAttempt,
          updatedAt: recentAttempt,
        },
        {
          ...jobFor(own),
          dedupeKey: "test-uncertain",
          status: "UNCERTAIN",
          template: "TERM_CANCELLED",
          lastError: EMAIL_JOB_OUTDATED,
          createdAt: expiredAttempt,
          updatedAt: nearCutoffAttempt,
        },
        {
          ...jobFor(own),
          dedupeKey: "test-returned",
          status: "RETURNED",
          createdAt: expiredAttempt,
          returnedAt,
          updatedAt: new Date(now - hourMs),
        },
        {
          ...jobFor(own),
          dedupeKey: "test-expired-returned",
          status: "RETURNED",
          createdAt: expiredAttempt,
          returnedAt: expiredAttempt,
          updatedAt: recentAttempt,
        },
        ...(["FAILED", "UNCERTAIN"] as const).map((status) => ({
          ...jobFor(own),
          dedupeKey: `test-expired-${status}`,
          status,
          createdAt: expiredAttempt,
          updatedAt: expiredAttempt,
        })),
        ...(["PENDING", "SENDING", "SENT"] as const).map((status) => ({
          ...jobFor(own),
          dedupeKey: `test-${status}`,
          status,
        })),
        {
          ...jobFor(own),
          dedupeKey: "test-outdated",
          status: "FAILED",
          lastError: EMAIL_JOB_OUTDATED,
        },
        { ...jobFor(foreign), dedupeKey: "test-foreign", status: "FAILED" },
      ],
    })
  })

  afterAll(() => prisma.$disconnect())

  it("counts and lists only genuine delivery issues reported in the past 30 days", async () => {
    const response = await get()
    expect(response.status).toBe(200)
    const list = await response.json()
    expect(list).toHaveLength(3)
    expect(list[0]).toEqual({
      id: expect.any(String),
      applicationId,
      recipient: "snapshot@example.com",
      recipientName: null,
      status: "FAILED",
      template: "APPLICATION_CHANGE",
      applicationChangeKind: "CONFIRMED",
      lastAttemptAt: recentAttempt.toISOString(),
    })
    expect(list[1]).toMatchObject({
      applicationId,
      status: "RETURNED",
      lastAttemptAt: returnedAt.toISOString(),
    })
    expect(list[2]).toMatchObject({
      applicationId,
      status: "UNCERTAIN",
      template: "TERM_CANCELLED",
      lastAttemptAt: nearCutoffAttempt.toISOString(),
    })
    expect((await (await get("/attention")).json()).emailDeliveryIssues).toEqual({
      failed: 1,
      uncertain: 1,
      returned: 1,
    })
  })

  it("requires an organizer session with access to the event", async () => {
    expect((await get(path, "")).status).toBe(401)
    const participant = await signIn("ucastnik@example.com", "password4")
    expect((await get(path, participant)).status).toBe(403)
    expect((await get(path, cookie, foreignEventId)).status).toBe(403)
  })

  it("returns an empty list for another event in the same organization", async () => {
    const { id } = await prisma.event.findUniqueOrThrow({
      where: { publicToken: "demo-rodinny-vikend-2027" },
    })
    const response = await get(path, cookie, id)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([])
  })
})
