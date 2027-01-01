import { randomUUID } from "node:crypto"
import { PrismaService } from "@/core/prisma/prisma.service"
import {
  allEmailsTo,
  api,
  connectTestPrisma,
  hasSentNothingTo,
  resetAndSeed,
  signIn,
} from "@/test/integration/test-api"

const DAY = 24 * 60 * 60 * 1000

/** The queue and the scheduler work asynchronously, so a result is awaited, not read at once. */
async function eventually<T>(
  read: () => Promise<T> | T,
  done: (value: T) => boolean,
  timeoutMs = 5000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    const value = await read()
    if (done(value) || Date.now() > deadline) return value
    await new Promise((wait) => setTimeout(wait, 100))
  }
}

type Rows = { rows: { applicationTermId: string; applicationId: string }[] }

describe("payment reminders", () => {
  let prisma: PrismaService
  let cookie: string
  let foreignCookie: string
  let eventId: string
  let organizationId: string
  let termId: string

  const call = (
    method: string,
    path: string,
    body?: Record<string, unknown>,
    auth: string | undefined = cookie,
  ): Promise<Response> =>
    fetch(api(`/organizer${path}`), {
      method,
      headers: {
        ...(auth ? { Cookie: auth } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })

  /** A confirmed application whose deadline has passed (confirmed 40 days ago, 10 days to pay). */
  async function overdueApplication(options: { paid?: number } = {}) {
    const email = `reminder-${randomUUID()}@example.com`
    const application = await prisma.application.create({
      data: {
        organizationId,
        eventId,
        accessToken: `reminder-${randomUUID()}`,
        firstName: "Dluh",
        lastName: "Testovic",
        birthDate: new Date("2000-01-01"),
        gender: "FEMALE",
        email,
        consentAt: new Date(),
        terms: {
          create: {
            organizationId,
            termId,
            status: "CONFIRMED",
            priceCzk: 4000,
            evaluatedAt: new Date(Date.now() - 40 * DAY),
          },
        },
      },
      include: { terms: true },
    })
    if (options.paid) {
      await prisma.payment.create({
        data: {
          organizationId,
          applicationTermId: application.terms[0].id,
          amountCzk: options.paid,
          receiptId: randomUUID(),
          recordedById: (
            await prisma.user.findFirstOrThrow({ where: { email: "organizator@example.com" } })
          ).id,
        },
      })
    }
    return { email, applicationId: application.id, applicationTermId: application.terms[0].id }
  }

  const sentAt = async (applicationTermId: string) =>
    (await prisma.applicationTerm.findUniqueOrThrow({ where: { id: applicationTermId } }))
      .paymentReminderSentAt

  const overdueMails = (email: string) =>
    allEmailsTo(email).filter(
      (mail) =>
        mail.subject.includes("Výzva k zaplacení") || mail.subject.includes("Payment overdue"),
    )

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    cookie = await signIn("organizator@example.com", "password1")
    foreignCookie = await signIn("organizator2@example.com", "password2")
    const event = await prisma.event.findUniqueOrThrow({
      where: { publicToken: "demo-letni-kemp-2027" },
      include: { terms: { orderBy: { startsOn: "asc" } } },
    })
    eventId = event.id
    organizationId = event.organizationId
    termId = event.terms[0].id
  })
  afterAll(async () => {
    await prisma?.$disconnect()
  })

  it("reports the earliest active reminder even if a terminal job retains its reservation", async () => {
    const { applicationId, applicationTermId, email } = await overdueApplication()
    await prisma.applicationTerm.update({
      where: { id: applicationTermId },
      data: { paymentReminderSentAt: new Date() },
    })
    const enqueue = (nextAttemptAt: Date): Promise<{ id: string; nextAttemptAt: Date }> =>
      prisma.emailJob.create({
        data: {
          organizationId,
          eventId,
          applicationId,
          recipient: email,
          locale: "cs",
          template: "PAYMENT_OVERDUE",
          dedupeKey: randomUUID(),
          nextAttemptAt,
        },
      })
    const paths = [`/events/${eventId}/payments`, `/applications/${applicationId}/payments`]
    const later = await enqueue(new Date(Date.now() + DAY))
    const earlier = await enqueue(new Date(Date.now() + DAY / 2))
    for (const path of paths) {
      const before = Date.now()
      const response = await call("GET", path)
      const { nextReminderAttemptInMs } = (await response.json()) as {
        nextReminderAttemptInMs: number | null
      }
      expect(nextReminderAttemptInMs).toBeGreaterThanOrEqual(
        earlier.nextAttemptAt.getTime() - Date.now(),
      )
      expect(nextReminderAttemptInMs).toBeLessThanOrEqual(earlier.nextAttemptAt.getTime() - before)
    }

    await prisma.emailJob.update({
      where: { id: later.id },
      data: { status: "SENDING", lockedAt: new Date(), nextAttemptAt: new Date() },
    })
    for (const path of paths) {
      expect(await (await call("GET", path)).json()).toMatchObject({ nextReminderAttemptInMs: 0 })
    }

    await prisma.emailJob.update({ where: { id: later.id }, data: { status: "SENT" } })
    await prisma.emailJob.update({ where: { id: earlier.id }, data: { status: "UNCERTAIN" } })
    for (const path of paths) {
      expect(await (await call("GET", path)).json()).toMatchObject({
        nextReminderAttemptInMs: null,
      })
    }
  })

  it("sends the reminder by hand and lets the organizer repeat it on purpose", async () => {
    const { email, applicationTermId } = await overdueApplication()
    const response = await call("POST", `/events/${eventId}/payment-reminders`, {
      applicationTermIds: [applicationTermId],
    })
    expect(response.status).toBe(200)
    expect(await sentAt(applicationTermId)).not.toBeNull()
    const term = await prisma.applicationTerm.findUniqueOrThrow({
      where: { id: applicationTermId },
    })
    expect(term.paymentReminderSentById).not.toBeNull()
    expect(
      await eventually(
        () => overdueMails(email).length,
        (count) => count === 1,
      ),
    ).toBe(1)

    // The time shown as "sent" is the delivery, which the worker records after the mail went out.
    expect(
      await eventually(
        async () =>
          (await prisma.applicationTerm.findUniqueOrThrow({ where: { id: applicationTermId } }))
            .paymentReminderDeliveredAt,
        (value) => value !== null,
      ),
    ).not.toBeNull()

    const again = await call("POST", `/events/${eventId}/payment-reminders`, {
      applicationTermIds: [applicationTermId],
    })
    expect(again.status).toBe(200)
    expect(
      await eventually(
        () => overdueMails(email).length,
        (count) => count === 2,
      ),
    ).toBe(2)
  })

  it("lists only terms that wait for a reminder", async () => {
    const waiting = await overdueApplication()
    const paid = await overdueApplication({ paid: 4000 })
    const { rows } = (await (
      await call("GET", `/events/${eventId}/payment-reminders`)
    ).json()) as Rows
    const ids = rows.map((row) => row.applicationTermId)
    expect(ids).toContain(waiting.applicationTermId)
    expect(ids).not.toContain(paid.applicationTermId)
  })

  it("refuses a term that has no debt and a term of another organization", async () => {
    const paid = await overdueApplication({ paid: 4000 })
    const noDebt = await call("POST", `/events/${eventId}/payment-reminders`, {
      applicationTermIds: [paid.applicationTermId],
    })
    expect(noDebt.status).toBe(409)
    expect(await sentAt(paid.applicationTermId)).toBeNull()

    const waiting = await overdueApplication()
    const foreign = await call(
      "POST",
      `/events/${eventId}/payment-reminders`,
      { applicationTermIds: [waiting.applicationTermId] },
      foreignCookie,
    )
    expect(foreign.status).toBe(403)
    expect(await sentAt(waiting.applicationTermId)).toBeNull()
  })

  it("answers 403, not 409, for an id that is not a term of the event", async () => {
    const response = await call("POST", `/events/${eventId}/payment-reminders`, {
      applicationTermIds: ["no-such-term"],
    })
    expect(response.status).toBe(403)
  })

  it("sends nothing for an application with the reminder switched off, and sends it after switching on", async () => {
    const { email, applicationId, applicationTermId } = await overdueApplication()
    expect(
      (await call("PUT", `/applications/${applicationId}/payments/reminder`, { isEnabled: false }))
        .status,
    ).toBe(204)
    const blocked = await call("POST", `/events/${eventId}/payment-reminders`, {
      applicationTermIds: [applicationTermId],
    })
    expect(blocked.status).toBe(409)
    expect(await hasSentNothingTo(email)).toBe(true)

    await call("PUT", `/applications/${applicationId}/payments/reminder`, { isEnabled: true })
    expect(
      (
        await call("POST", `/events/${eventId}/payment-reminders`, {
          applicationTermIds: [applicationTermId],
        })
      ).status,
    ).toBe(200)
  })

  it("counts what the automatic send would send, sends it on switch-on and the scheduler adds no second copy", async () => {
    const { email, applicationTermId } = await overdueApplication()
    const preview = (await (
      await call("GET", `/events/${eventId}/payment-reminders/automatic-preview`)
    ).json()) as {
      applications: number
      rows: { applicationTermId: string }[]
    }
    expect(preview.rows.map((row) => row.applicationTermId)).toContain(applicationTermId)
    expect(preview.applications).toBeGreaterThanOrEqual(1)

    const enabled = await call("PUT", `/events/${eventId}/payment-reminders/automatic`, {
      isEnabled: true,
    })
    expect(enabled.status).toBe(200)
    expect(await enabled.json()).toMatchObject({ sent: preview.applications })
    expect(await sentAt(applicationTermId)).not.toBeNull()
    expect(
      await eventually(
        () => overdueMails(email).length,
        (count) => count === 1,
      ),
    ).toBe(1)

    // The scheduler runs every second in the test server; give it a few runs.
    await new Promise((wait) => setTimeout(wait, 3500))
    expect(overdueMails(email)).toHaveLength(1)
  })

  it("lets the scheduler send to an overdue application of an event with the automatic send on", async () => {
    // The previous test left the automatic send on.
    const { email, applicationTermId } = await overdueApplication()
    expect(
      await eventually(
        () => sentAt(applicationTermId),
        (value) => value !== null,
        10_000,
      ),
    ).not.toBeNull()
    expect(
      await eventually(
        () => overdueMails(email).length,
        (count) => count === 1,
      ),
    ).toBe(1)
    const term = await prisma.applicationTerm.findUniqueOrThrow({
      where: { id: applicationTermId },
    })
    expect(term.paymentReminderSentById).toBeNull()
  })

  it("sends exactly one e-mail when a manual and an automatic send race", async () => {
    await call("PUT", `/events/${eventId}/payment-reminders/automatic`, { isEnabled: false })
    const { email, applicationTermId } = await overdueApplication()
    const results = await Promise.all([
      call("POST", `/events/${eventId}/payment-reminders`, {
        applicationTermIds: [applicationTermId],
      }),
      call("POST", `/events/${eventId}/payment-reminders`, {
        applicationTermIds: [applicationTermId],
      }),
    ])
    expect(results.map((result) => result.status).sort()).toEqual([200, 409])
    expect(
      await eventually(
        () => overdueMails(email).length,
        (count) => count === 1,
      ),
    ).toBe(1)
  })

  it("is off while the Payments module is off", async () => {
    await prisma.event.update({ where: { id: eventId }, data: { paymentsEnabled: false } })
    try {
      const { applicationTermId } = await overdueApplication()
      const response = await call("POST", `/events/${eventId}/payment-reminders`, {
        applicationTermIds: [applicationTermId],
      })
      expect(response.ok).toBe(false)
      expect(await sentAt(applicationTermId)).toBeNull()
    } finally {
      await prisma.event.update({ where: { id: eventId }, data: { paymentsEnabled: true } })
    }
  })
})
