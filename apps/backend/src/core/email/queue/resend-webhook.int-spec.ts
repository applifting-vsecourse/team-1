import { randomUUID } from "node:crypto"
import { PrismaEmailJobRepository } from "@/core/email/queue/prisma-email-job.repository"
import { PrismaService } from "@/core/prisma/prisma.service"
import type { EmailJob } from "@/generated/prisma/client"
import { NotificationsRepository } from "@/modules/notifications/repositories/notifications.repository"
import { api, connectTestPrisma, resetAndSeed } from "@/test/integration/test-api"
import { Webhook } from "standardwebhooks"

type Job = { id: string; providerMessageId: string }

describe("Resend delivery webhook", () => {
  let prisma: PrismaService
  let jobs: PrismaEmailJobRepository
  let bell: NotificationsRepository
  let applicationId: string
  let organizationId: string
  let eventId: string
  let organizers: string[]
  const recipient = "applicant@example.com"
  const sentAt = new Date(Date.now() - 3600000)
  const returnedAt = new Date(Date.now() - 600000)

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    jobs = new PrismaEmailJobRepository(prisma)
    bell = new NotificationsRepository(prisma)
  })

  beforeEach(async () => {
    await resetAndSeed(prisma)
    const event = await prisma.event.findUniqueOrThrow({
      where: { publicToken: "demo-letni-kemp-2027" },
    })
    organizationId = event.organizationId
    eventId = event.id
    applicationId = (await prisma.application.findFirstOrThrow({ where: { eventId } })).id
    await prisma.user.create({
      data: {
        id: randomUUID(),
        name: "Second organizer",
        email: "second-organizer@example.com",
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        accountType: "ORGANIZER",
        memberships: { create: { organizationId } },
      },
    })
    organizers = (
      await prisma.user.findMany({
        where: { accountType: "ORGANIZER", memberships: { some: { organizationId } } },
      })
    ).map((user) => user.id)
  })
  afterAll(() => prisma.$disconnect())

  async function createJob(sending = false): Promise<Job> {
    const providerMessageId = randomUUID()
    const { id } = await prisma.emailJob.create({
      data: {
        organizationId,
        eventId,
        applicationId,
        recipient,
        locale: "cs",
        template: "SUBMISSION_CONFIRMATION",
        dedupeKey: randomUUID(),
        status: "SENDING",
        lockedAt: new Date(),
      },
    })
    if (!sending) await jobs.markSent(id, sentAt, providerMessageId)
    return { id, providerMessageId }
  }

  function bounce(job: Job, type = "Permanent", subType = "General"): object {
    return {
      type: "email.bounced",
      created_at: returnedAt.toISOString(),
      data: {
        email_id: job.providerMessageId,
        created_at: sentAt.toISOString(),
        to: [recipient],
        tags: { togena_job_id: job.id },
        bounce: { type, subType, message: "Mailbox unavailable" },
      },
    }
  }

  function post(
    payload: object,
    auth: "valid" | "missing" | "invalid" | "modified" | "expired" = "valid",
  ): Promise<Response> {
    const raw = JSON.stringify(payload, null, 2)
    const timestamp = new Date(Date.now() - (auth === "expired" ? 600000 : 0))
    const id = "msg_" + randomUUID()
    const signature = new Webhook(process.env.TEST_RESEND_WEBHOOK_SECRET!).sign(id, timestamp, raw)
    const headers: Record<string, string> = { "content-type": "application/json" }
    if (auth !== "missing") {
      headers["svix-id"] = id
      headers["svix-timestamp"] = String(Math.floor(timestamp.getTime() / 1000))
      headers["svix-signature"] = auth === "invalid" ? "v1,aW52YWxpZA==" : signature
    }
    return fetch(api("/webhooks/resend"), {
      method: "POST",
      headers,
      body: auth === "modified" ? raw + " " : raw,
    })
  }

  const read = (id: string): Promise<EmailJob> =>
    prisma.emailJob.findUniqueOrThrow({ where: { id } })

  it("rejects unsigned, incorrectly signed, modified and stale requests", async () => {
    const job = await createJob()
    const before = await read(job.id)
    for (const auth of ["missing", "invalid", "modified", "expired"] as const) {
      expect((await post(bounce(job), auth)).status).toBe(401)
      expect(await read(job.id)).toEqual(before)
    }
  })

  it("acknowledges unrelated events, temporary failures and suppression without changing the job", async () => {
    const job = await createJob()
    const before = await read(job.id)
    for (const payload of [
      { ...bounce(job), type: "email.delivered" },
      bounce(job, "Transient", "MailboxFull"),
      bounce(job, "Permanent", "Suppressed"),
      bounce(job, "Permanent", "OnAccountSuppressionList"),
    ]) {
      expect((await post(payload)).status).toBe(200)
      expect(await read(job.id)).toEqual(before)
    }
    expect(await prisma.notification.count({ where: { type: "EMAIL_DELIVERY" } })).toBe(0)
  })

  it("does not trust a tag in place of the provider ID or notify about expired returns", async () => {
    const job = await createJob()
    const other = await createJob()
    const mismatched = bounce({ ...job, providerMessageId: other.providerMessageId })
    expect((await post(mismatched)).status).toBe(200)
    expect((await read(job.id)).status).toBe("SENT")
    expect((await read(other.id)).status).toBe("SENT")

    const past = new Date(Date.now() - 31 * 86400000).toISOString()
    expect((await post({ ...bounce(job), created_at: past })).status).toBe(200)
    expect((await read(job.id)).returnedAt?.toISOString()).toBe(past)
    expect(await prisma.notification.count({ where: { type: "EMAIL_DELIVERY" } })).toBe(0)
  })

  it("matches the provider ID when the optional job tag is absent", async () => {
    const job = await createJob()
    const payload = {
      type: "email.bounced",
      created_at: returnedAt.toISOString(),
      data: { email_id: job.providerMessageId, bounce: { type: "Permanent" } },
    }
    expect((await post(payload)).status).toBe(200)
    expect(await read(job.id)).toMatchObject({ status: "RETURNED", returnedAt })
  })

  it("retries an early bounce and records concurrent deliveries once per organizer and message", async () => {
    const job = await createJob(true)
    const other = await createJob()
    const payload = bounce(job)
    expect((await post(payload)).status).toBe(503)
    expect((await read(job.id)).status).toBe("SENDING")
    await jobs.markSent(job.id, sentAt, job.providerMessageId)
    const responses = await Promise.all([post(payload), post(payload)])
    expect(responses.map((response) => response.status)).toEqual([200, 200])
    await jobs.markSent(job.id, new Date(), randomUUID())
    expect(await read(job.id)).toMatchObject({
      status: "RETURNED",
      returnedAt,
      providerMessageId: job.providerMessageId,
      sentAt,
    })
    expect(await read(other.id)).toMatchObject({ status: "SENT", returnedAt: null })
    expect(await prisma.notification.count({ where: { type: "EMAIL_DELIVERY" } })).toBe(
      organizers.length,
    )
    for (const userId of organizers) {
      expect(await bell.listForUser(userId)).toEqual([
        expect.objectContaining({
          type: "EMAIL_DELIVERY",
          params: expect.objectContaining({ eventId, count: 1 }),
        }),
      ])
    }
  })
})
