import { EMAIL_JOB_OUTDATED } from "@/core/email/queue/email-job.repository"
import { PrismaService } from "@/core/prisma/prisma.service"
import { Prisma } from "@/generated/prisma/client"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

const path = "/attention/email-delivery-issues"

describe("organizer email delivery issues (US-857)", () => {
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

    await prisma.emailJob.createMany({
      data: [
        {
          ...jobFor(own),
          recipient: "snapshot@example.com",
          dedupeKey: "test-failed",
          status: "FAILED",
          payload: { data: { kind: "CONFIRMED", accessToken: "private" } },
          updatedAt: new Date("2026-12-01T08:14:00Z"),
        },
        {
          ...jobFor(own),
          dedupeKey: "test-uncertain",
          status: "UNCERTAIN",
          template: "TERM_CANCELLED",
          lastError: EMAIL_JOB_OUTDATED,
          updatedAt: new Date("2026-12-01T08:13:00Z"),
        },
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

  it("counts and lists only genuine terminal delivery issues with safe display data", async () => {
    const response = await get()
    expect(response.status).toBe(200)
    const list = await response.json()
    expect(list).toHaveLength(2)
    expect(list[0]).toEqual({
      id: expect.any(String),
      applicationId,
      recipient: "snapshot@example.com",
      recipientName: null,
      status: "FAILED",
      template: "APPLICATION_CHANGE",
      applicationChangeKind: "CONFIRMED",
      lastAttemptAt: "2026-12-01T08:14:00.000Z",
    })
    expect(list[1]).toMatchObject({
      applicationId,
      status: "UNCERTAIN",
      template: "TERM_CANCELLED",
      lastAttemptAt: "2026-12-01T08:13:00.000Z",
    })
    expect((await (await get("/attention")).json()).emailDeliveryIssues).toEqual({
      failed: 1,
      uncertain: 1,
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
