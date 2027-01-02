// #737: e-mails of bulk actions go through the queue instead of the HTTP request.
import { EmailDeliveryError } from "@/core/email/interfaces/email-delivery.error"
import { EmailService } from "@/core/email/interfaces/email-service.interface"
import { EmailFailureService } from "@/core/email/queue/email-failure.service"
import { EmailQueueWorker } from "@/core/email/queue/email-queue.worker"
import { LEASE_MS, PrismaEmailJobRepository } from "@/core/email/queue/prisma-email-job.repository"
import { PrismaService } from "@/core/prisma/prisma.service"
import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { approvedTermChangeEmail } from "@/modules/applications/domain/change-request"
import { variableSymbol } from "@/modules/applications/domain/variable-symbol"
import { ApplicationsRepository } from "@/modules/applications/repositories/applications.repository"
import { ChangeRequestRepository } from "@/modules/applications/repositories/change-request.repository"
import { SubstitutesRepository } from "@/modules/applications/repositories/substitutes.repository"
import { TermStatusRepository } from "@/modules/applications/repositories/term-status.repository"
import { NotificationsRepository } from "@/modules/notifications/repositories/notifications.repository"
import { buildChangeProps } from "@/modules/participants/domain/confirmation-email"
import { QueuedEmail } from "@/modules/participants/domain/queued-email"
import { ApplicationChangeEmailRepository } from "@/modules/participants/repositories/application-change-email.repository"
import { QueuedEmailRepository } from "@/modules/participants/repositories/queued-email.repository"
import { PaymentsRepository } from "@/modules/payments/repositories/payments.repository"
import {
  allEmailsTo,
  api,
  connectTestPrisma,
  resetAndSeed,
  signIn,
} from "@/test/integration/test-api"

describe("e-mail queue (integration)", () => {
  let prisma: PrismaService
  let cookie: string
  let organizationId: string
  let eventId: string
  let termId: string
  let counter = 0

  const addApplications = async (count: number): Promise<{ id: string; email: string }[]> => {
    const added: { id: string; email: string }[] = []
    for (let index = 0; index < count; index++) {
      const email = `queue-${++counter}-${Date.now()}@example.com`
      const { id } = await prisma.application.create({
        data: {
          organizationId,
          eventId,
          accessToken: `queue-${counter}-${Date.now()}`,
          firstName: "Test",
          lastName: `Applicant${counter}`,
          birthDate: new Date("2010-01-01"),
          gender: "MALE",
          email,
          consentAt: new Date(),
          terms: { create: [{ organizationId, termId, status: "TO_EVALUATE", priceCzk: 1000 }] },
        },
      })
      added.push({ id, email })
    }
    return added
  }
  const post = (path: string, body: unknown) =>
    fetch(api(`/organizer/events/${eventId}/terms/${termId}/${path}`), {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify(body),
    })
  const jobsOf = (applications: { id: string }[]) =>
    prisma.emailJob.findMany({
      where: { applicationId: { in: applications.map((row) => row.id) } },
      orderBy: { createdAt: "asc" },
    })
  const waitUntilSent = async (applications: { id: string }[], count: number) => {
    const deadline = Date.now() + 20_000
    for (;;) {
      const jobs = await jobsOf(applications)
      if (jobs.filter((job) => job.status === "SENT").length >= count) return jobs
      if (Date.now() > deadline) throw new Error("The queue did not send the e-mails in time")
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    cookie = await signIn("organizator@example.com", "password1")
    const organizer = await prisma.user.findUniqueOrThrow({
      where: { email: "organizator@example.com" },
      include: { memberships: true },
    })
    organizationId = organizer.memberships[0].organizationId
    const event = await prisma.event.create({
      data: {
        organizationId,
        name: "Queue",
        publicToken: "email-queue-event",
        terms: {
          create: [
            {
              organizationId,
              number: 1,
              name: "T1",
              rooms: { create: [{ organizationId, name: "A", capacity: 50, gender: "MALE" }] },
              startsOn: new Date("2027-07-01"),
              endsOn: new Date("2027-07-08"),
              priceCzk: 1000,
            },
          ],
        },
      },
      include: { terms: true },
    })
    eventId = event.id
    termId = event.terms[0].id
  })
  afterAll(async () => {
    await prisma?.$disconnect()
  })

  describe("in the running server", () => {
    let applications: { id: string; email: string }[]

    it("answers a bulk action before the e-mails are out and sends each exactly once", async () => {
      applications = await addApplications(15)
      const body = { decision: "WAITLIST", applicationIds: applications.map((row) => row.id) }

      expect((await post("bulk-decision", body)).status).toBe(200)

      // The worker pauses between e-mails, so 15 of them take seconds: the answer did not wait.
      const queued = await jobsOf(applications)
      expect(queued).toHaveLength(15)
      expect(queued.some((job) => job.status !== "SENT")).toBe(true)

      const sent = await waitUntilSent(applications, 15)
      for (const job of sent) {
        expect(job).toMatchObject({ attempts: 1, payload: null, html: null, subject: null })
      }
      // The same request again changes nothing, so nothing more is queued or sent.
      expect((await post("bulk-decision", body)).status).toBe(200)
      expect(await jobsOf(applications)).toHaveLength(15)
      await new Promise((resolve) => setTimeout(resolve, 500))
      for (const { email } of applications) expect(allEmailsTo(email)).toHaveLength(1)
    })

    it("queues one e-mail per applicant when a term is cancelled", async () => {
      const response = await post("cancel", { reason: "Storm" })
      expect(response.status).toBeLessThan(300)

      const jobs = await waitUntilSent(applications, 30)
      const cancelled = jobs.filter((job) => job.template === "TERM_CANCELLED")
      expect(cancelled.map((job) => job.recipient).sort()).toEqual(
        applications.map((row) => row.email).sort(),
      )
      await new Promise((resolve) => setTimeout(resolve, 500))
      for (const { email } of applications) expect(allEmailsTo(email)).toHaveLength(2)
    })
  })

  // The server runs without the queue timer and nobody calls it here, so only these workers send.
  describe("worker over the database", () => {
    const provider = (
      send: (to: string) => void = () => undefined,
    ): EmailService & { sent: string[] } => {
      const sent: string[] = []
      return {
        sent,
        sendEmail: async (to) => {
          send(to)
          sent.push(to)
        },
      }
    }
    const worker = (email: EmailService) =>
      new EmailQueueWorker(
        new PrismaEmailJobRepository(prisma),
        new EmailFailureService(new UnitOfWork(prisma)),
        email,
        async () => ({ subject: "Subject", html: "<p>Body</p>" }),
        0,
      )
    const enqueue = async (count: number) => {
      await prisma.emailJob.deleteMany()
      const applications = await addApplications(count)
      const repository = new PrismaEmailJobRepository(prisma)
      const jobs = applications.map(({ id, email }) => ({
        organizationId,
        eventId,
        applicationId: id,
        template: "APPLICATION_CHANGE" as const,
        recipient: email,
        locale: "cs" as const,
        dedupeKey: `test:${id}`,
        data: { email },
      }))
      await prisma.$transaction((tx) => repository.enqueue(tx, jobs))
      // A second write of the same event adds nothing.
      await prisma.$transaction((tx) => repository.enqueue(tx, jobs))
      return applications
    }
    const later = (ms: number) => () => new Date(Date.now() + ms)

    it("records a provider failure, keeps the change and sends once after a restart", async () => {
      const [application] = await enqueue(1)
      const down = provider(() => {
        throw new EmailDeliveryError("Provider is down", "NOT_SENT")
      })

      await worker(down).drain()

      expect((await jobsOf([application]))[0]).toMatchObject({
        status: "PENDING",
        attempts: 1,
        lastError: "Provider is down",
      })
      expect(await prisma.application.count({ where: { id: application.id } })).toBe(1)

      const up = provider()
      await worker(up).drain()
      expect(up.sent).toEqual([])
      await worker(up).drain(later(2 * 60_000))
      await worker(up).drain(later(60 * 60_000))
      expect(up.sent).toEqual([application.email])
      expect((await jobsOf([application]))[0]).toMatchObject({ status: "SENT", attempts: 2 })
    })

    it("sends each job once when two workers run at the same time", async () => {
      const applications = await enqueue(10)
      const email = provider()

      await Promise.all([worker(email).drain(), worker(email).drain()])

      expect([...email.sent].sort()).toEqual(applications.map((row) => row.email).sort())
    })

    it("does not repeat a send a stopped worker may have made, without an idempotent provider", async () => {
      const [application] = await enqueue(1)
      const jobs = new PrismaEmailJobRepository(prisma)
      const claimed = await jobs.claimNext(new Date())
      await jobs.saveContent(claimed!.id, { subject: "Subject", html: "<p>Body</p>" })
      const email = provider()

      await worker(email).drain()
      expect((await jobsOf([application]))[0].status).toBe("SENDING")
      await worker(email).drain(later(LEASE_MS + 1_000))

      expect(email.sent).toEqual([])
      expect((await jobsOf([application]))[0].status).toBe("UNCERTAIN")
    })
  })

  describe("a message overtaken by a newer change", () => {
    // The real repositories in this process: the server does not look at the queue by itself.
    const jobs = () => new PrismaEmailJobRepository(prisma)
    const statuses = () =>
      new TermStatusRepository(
        prisma,
        new NotificationsRepository(prisma),
        jobs(),
        new SubstitutesRepository(prisma),
      )
    const payments = () =>
      new PaymentsRepository(prisma, new NotificationsRepository(prisma), jobs())
    const worker = (sendEmail: EmailService["sendEmail"]) => {
      const outdated = new QueuedEmailRepository(prisma)
      return new EmailQueueWorker(
        jobs(),
        new EmailFailureService(new UnitOfWork(prisma)),
        { sendEmail },
        async (job) => ({ subject: (job.payload as QueuedEmail).template, html: "" }),
        0,
        (job) => outdated.isOutdated(job.payload as QueuedEmail),
      )
    }
    const drain = async (clock?: () => Date) => {
      const sent: string[] = []
      await worker(async (_to, subject) => void sent.push(subject)).drain(clock)
      return sent
    }
    let actorId: string
    const change = (applicationId: string, to: "CONFIRMED" | "CANCELLED") =>
      statuses().changeStatus(
        {
          organizationId,
          applicationId,
          termId,
          to,
          actorId,
          isOverCapacityConfirmed: false,
          isEmailQueued: true,
        },
        () => undefined,
      )
    let freshTerm = 1

    beforeAll(async () => {
      actorId = (
        await prisma.user.findUniqueOrThrow({ where: { email: "organizator@example.com" } })
      ).id
    })
    // The earlier tests cancelled the term.
    beforeEach(async () => {
      await prisma.emailJob.deleteMany()
      const term = await prisma.term.create({
        data: {
          organizationId,
          eventId,
          number: ++freshTerm,
          startsOn: new Date("2027-08-01"),
          endsOn: new Date("2027-08-08"),
          priceCzk: 1000,
        },
      })
      termId = term.id
    })

    it("marks only the newly confirmed term for payment in the change e-mail", async () => {
      const [application] = await addApplications(1)
      const changedNumber = freshTerm
      const other = await prisma.term.create({
        data: {
          organizationId,
          eventId,
          number: ++freshTerm,
          startsOn: new Date("2027-09-01"),
          endsOn: new Date("2027-09-08"),
          priceCzk: 1500,
        },
      })
      await prisma.applicationTerm.create({
        data: {
          organizationId,
          applicationId: application.id,
          termId: other.id,
          status: "CONFIRMED",
          priceCzk: other.priceCzk,
        },
      })

      await change(application.id, "CONFIRMED")

      const job = await prisma.emailJob.findFirstOrThrow({
        where: { applicationId: application.id, template: "APPLICATION_CHANGE" },
      })
      expect(job.payload).toMatchObject({
        data: {
          application: {
            terms: [
              { termNumber: changedNumber, status: "CONFIRMED", includedInChange: true },
              { termNumber: other.number, status: "CONFIRMED", includedInChange: false },
            ],
          },
        },
      })
    })

    it("uses the payment ledger at delivery for a confirmation already in the queue", async () => {
      const [application] = await addApplications(1)
      await change(application.id, "CONFIRMED")
      const applicationTerm = await prisma.applicationTerm.findFirstOrThrow({
        where: { applicationId: application.id, termId },
        include: { term: { select: { number: true } } },
      })
      const termNumber = applicationTerm.term.number
      await prisma.payment.createMany({
        data: [
          { amountCzk: 600, cancelledAt: null },
          { amountCzk: -100, cancelledAt: null },
          { amountCzk: 500, cancelledAt: new Date() },
        ].map((payment, index) => ({
          ...payment,
          organizationId,
          applicationTermId: applicationTerm.id,
          receiptId: `after-enqueue:${application.id}:${index}`,
          recordedById: actorId,
        })),
      })

      const job = await jobs().claimNext(new Date())
      const queued = job?.payload as QueuedEmail | undefined
      if (queued?.template !== "APPLICATION_CHANGE" || queued.data.kind !== "CONFIRMED") {
        throw new Error("Missing confirmation job")
      }
      const { data } = queued
      const balances = await new ApplicationChangeEmailRepository(prisma).balances(
        data.application.accessToken,
        queued.basis?.statusChangeId,
      )
      expect(balances).toEqual({
        changedTermNumber: termNumber,
        terms: [{ termNumber, owedCzk: 500 }],
      })
      // Older jobs did not have includedInChange flags, but still identify their term via the basis.
      const legacyChange = {
        ...data,
        kind: "CONFIRMED" as const,
        application: {
          ...data.application,
          terms: data.application.terms.map((term) => ({ ...term, includedInChange: undefined })),
        },
      }
      expect(buildChangeProps(legacyChange, "https://app", balances).payment).toMatchObject({
        amount: expect.stringContaining("500"),
        variableSymbol: variableSymbol(data.application.number),
      })
    })

    it.each([
      ["retries an approval whose term still stands", false, false, "SENT"],
      ["drops an approval after its term was cancelled", true, false, "FAILED"],
      [
        "drops an older approval without an explicit basis after cancellation",
        true,
        true,
        "FAILED",
      ],
    ] as const)("%s", async (_name, cancel, legacy, status) => {
      const [{ id: applicationId, email }] = await addApplications(1)
      const row = await prisma.applicationTerm.update({
        where: { applicationId_termId: { applicationId, termId } },
        data: { status: "CONFIRMED" },
        include: { application: true, term: true },
      })
      const { accessToken, firstName, lastName, number } = row.application
      const approval = approvedTermChangeEmail(
        organizationId,
        { id: applicationId, eventId, applicationId },
        {
          email,
          locale: "cs",
          eventName: "Queue",
          organizationName: "Test",
          bankAccount: "",
          kind: "TERMS_CHANGED",
          termName: "",
          gender: "MALE",
          isAmountChanged: true,
          application: {
            accessToken,
            firstName,
            lastName,
            number,
            terms: [
              {
                name: "Term",
                termNumber: row.term.number,
                status: row.status,
                priceCzk: row.priceCzk,
                includedInChange: true,
              },
            ],
          },
        },
      )
      if (legacy) {
        const { data } = approval.data as Extract<QueuedEmail, { template: "APPLICATION_CHANGE" }>
        approval.data = { data }
      }
      await prisma.$transaction((tx) => jobs().enqueue(tx, [approval]))

      await worker(async () => {
        throw new EmailDeliveryError("Provider is down", "NOT_SENT")
      }).drain()
      const where = { dedupeKey: approval.dedupeKey }
      const pending = await prisma.emailJob.findUniqueOrThrow({ where })
      expect(pending).toMatchObject({ status: "PENDING", attempts: 1 })

      if (cancel) await change(applicationId, "CANCELLED")

      expect(await drain(() => pending.nextAttemptAt)).toEqual(["APPLICATION_CHANGE"])
      const result = await prisma.emailJob.findUniqueOrThrow({ where })
      expect(result).toMatchObject({ status, attempts: 2 })
      if (cancel) {
        expect(result.lastError).toContain("Outdated")
        expect(await prisma.emailJob.count({ where: { applicationId, status: "SENT" } })).toBe(1)
      }
    })

    it("sends only the newest status of the application", async () => {
      const [application] = await addApplications(1)
      await change(application.id, "CONFIRMED")
      await change(application.id, "CANCELLED")

      expect(await drain()).toHaveLength(1)

      const [confirmation, cancellation] = await jobsOf([application])
      expect(confirmation).toMatchObject({ status: "FAILED" })
      expect(confirmation.lastError).toContain("Outdated")
      expect(cancellation.status).toBe("SENT")
    })

    it.each([
      ["sends the confirmation of a payment that still stands", false, "SENT"],
      ["drops the confirmation of a payment cancelled meanwhile", true, "FAILED"],
    ])("%s", async (_name, isRemoved, status) => {
      const [application] = await addApplications(1)
      await prisma.applicationTerm.updateMany({
        where: { applicationId: application.id },
        data: { status: "CONFIRMED" },
      })
      const receiptId = `queue-receipt-${application.id}`
      await payments().record({
        applicationId: application.id,
        organizationId,
        recordedById: actorId,
        requestId: receiptId,
        source: "BANK_IMPORT",
      })
      if (isRemoved)
        await new UnitOfWork(prisma).run((tx) =>
          payments().remove(tx, application.id, organizationId, receiptId, actorId),
        )

      await drain()

      expect((await jobsOf([application]))[0]).toMatchObject({
        template: "PAYMENT_RECEIVED",
        status,
      })
    })
  })

  describe("messages that used to be sent in the request", () => {
    const jobs = () => new PrismaEmailJobRepository(prisma)
    const worker = (email: EmailService) =>
      new EmailQueueWorker(
        jobs(),
        new EmailFailureService(new UnitOfWork(prisma)),
        email,
        async (job) => ({ subject: (job.payload as QueuedEmail).template, html: "" }),
        0,
      )
    const down: EmailService = {
      sendEmail: async () => {
        throw new EmailDeliveryError("Provider is down", "NOT_SENT")
      },
    }
    const working = () => {
      const sent: string[] = []
      return { sent, sendEmail: async (_to: string, subject: string) => void sent.push(subject) }
    }
    const later = (ms: number) => () => new Date(Date.now() + ms)
    let actorId: string

    beforeAll(async () => {
      actorId = (
        await prisma.user.findUniqueOrThrow({ where: { email: "organizator@example.com" } })
      ).id
    })
    beforeEach(async () => {
      await prisma.emailJob.deleteMany()
      termId = (
        await prisma.term.create({
          data: {
            organizationId,
            eventId,
            number: 100 + ++counter,
            startsOn: new Date("2027-09-01"),
            endsOn: new Date("2027-09-08"),
            priceCzk: 1000,
          },
        })
      ).id
    })

    it("keeps the confirmation of a submission when the provider is down and sends it once later", async () => {
      const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } })
      const person = (lastName: string) => ({
        firstName: "Eva",
        lastName,
        birthDate: "2014-05-18",
        gender: "FEMALE" as const,
        email: `submission-${counter}@example.com`,
        locale: "cs" as const,
        userId: actorId,
        consentAt: new Date(),
        accessToken: `token-${lastName}-${counter}`,
        termIds: [termId],
      })

      const saved = await new ApplicationsRepository(prisma, jobs()).saveEvaluated(
        event,
        [person("Prvni"), person("Druha")],
        () => [
          [{ termId, status: "WAITLISTED", priceCzk: 1000 }],
          [{ termId, status: "WAITLISTED", priceCzk: 1000 }],
        ],
        () => ({
          template: "SUBMISSION_CONFIRMATION",
          data: { email: "submission@example.com", locale: "cs" } as never,
        }),
      )

      // One e-mail for the submission, kept with its first application.
      const queued = await prisma.emailJob.findMany()
      expect(queued).toHaveLength(1)
      expect(queued[0]).toMatchObject({
        template: "SUBMISSION_CONFIRMATION",
        applicationId: saved[0].id,
        dedupeKey: `submission-confirmation:${saved[0].id}`,
      })

      await worker(down).drain()
      expect(await prisma.emailJob.findMany()).toMatchObject([
        { status: "PENDING", attempts: 1, lastError: "Provider is down" },
      ])
      const up = working()
      await worker(up).drain(later(2 * 60_000))
      expect(up.sent).toEqual(["SUBMISSION_CONFIRMATION"])
      expect(await prisma.emailJob.findMany()).toMatchObject([{ status: "SENT", attempts: 2 }])
    })

    it("queues the decline of a change request with the decision", async () => {
      const [application] = await addApplications(1)
      const request = await prisma.changeRequest.create({
        data: {
          organizationId,
          eventId,
          applicationId: application.id,
          applicantId: actorId,
          currentTermIds: [termId],
          requestedTermIds: [termId],
        },
      })

      await new ChangeRequestRepository(prisma, jobs()).reject(
        organizationId,
        eventId,
        request.id,
        actorId,
        "Full",
      )

      expect(await prisma.emailJob.findMany()).toMatchObject([
        {
          template: "CHANGE_REQUEST_STATUS",
          applicationId: application.id,
          recipient: application.email,
          dedupeKey: `change-request-status:${request.id}:REJECTED`,
        },
      ])
      const up = working()
      await worker(up).drain()
      expect(up.sent).toEqual(["CHANGE_REQUEST_STATUS"])
    })

    it("queues the confirmation of a manually recorded payment and the notice of its removal", async () => {
      const [application] = await addApplications(1)
      await prisma.applicationTerm.updateMany({
        where: { applicationId: application.id },
        data: { status: "CONFIRMED" },
      })
      const payments = new PaymentsRepository(prisma, new NotificationsRepository(prisma), jobs())
      const receiptId = `manual-receipt-${application.id}`

      await payments.record({
        applicationId: application.id,
        organizationId,
        recordedById: actorId,
        requestId: receiptId,
      })
      await new UnitOfWork(prisma).run((tx) =>
        payments.remove(tx, application.id, organizationId, receiptId, actorId),
      )

      const queued = await jobsOf([application])
      expect(queued.map((job) => job.template).sort()).toEqual([
        "PAYMENT_CORRECTION",
        "PAYMENT_RECEIVED",
      ])
      await worker(down).drain()
      expect((await jobsOf([application])).every((job) => job.status === "PENDING")).toBe(true)
    })
  })
})
