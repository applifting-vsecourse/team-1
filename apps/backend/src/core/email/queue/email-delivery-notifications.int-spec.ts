import { randomUUID } from "node:crypto"
import { EmailFailureService } from "@/core/email/queue/email-failure.service"
import { EMAIL_JOB_OUTDATED } from "@/core/email/queue/email-job.repository"
import { PrismaService } from "@/core/prisma/prisma.service"
import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { NotificationsRepository } from "@/modules/notifications/repositories/notifications.repository"
import { OrganizersRepository } from "@/modules/organizers/repositories/organizers.repository"
import { connectTestPrisma, resetAndSeed } from "@/test/integration/test-api"

describe("organizer notifications for undelivered e-mails (integration)", () => {
  let prisma: PrismaService
  let failures: EmailFailureService
  let bell: NotificationsRepository
  let organizationId: string

  const organizer = (id: string, orgId: string) =>
    prisma.user.create({
      data: {
        id,
        name: id,
        email: `${id}@example.com`,
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        accountType: "ORGANIZER",
        memberships: { create: { organizationId: orgId } },
      },
    })

  const sending = async (name: string) => {
    const event = await prisma.event.upsert({
      where: { publicToken: name },
      create: { organizationId, name, publicToken: name },
      update: {},
    })
    const { id } = await prisma.emailJob.create({
      data: {
        organization: { connect: { id: organizationId } },
        status: "SENDING",
        lockedAt: new Date(),
        template: "SUBMISSION_CONFIRMATION",
        recipient: "applicant@example.com",
        locale: "cs",
        dedupeKey: randomUUID(),
        application: {
          create: {
            organizationId,
            accessToken: randomUUID(),
            firstName: "Test",
            lastName: "Applicant",
            birthDate: new Date("2010-01-01"),
            gender: "MALE",
            email: "applicant@example.com",
            consentAt: new Date(),
            eventId: event.id,
          },
        },
        event: { connect: { publicToken: name } },
      },
    })
    return id
  }

  beforeAll(async () => {
    prisma = await connectTestPrisma()
  })

  beforeEach(async () => {
    await resetAndSeed(prisma)
    failures = new EmailFailureService(new UnitOfWork(prisma))
    bell = new NotificationsRepository(prisma)
    const createOrg = (name: string) =>
      prisma.organization.create({ data: { name, bankAccount: "2900123456/2010" } })
    organizationId = (await createOrg("Camp")).id
    await organizer("alice", organizationId)
    await organizer("bob", organizationId)
    await organizer("outsider", (await createOrg("Other")).id)
  })

  afterAll(async () => {
    await prisma?.$disconnect()
  })

  it("excludes outdated failures but includes uncertain delivery even with the same error", async () => {
    await failures.giveUp(await sending("Spring"), "FAILED", EMAIL_JOB_OUTDATED)
    expect(await bell.countUnread("alice")).toBe(0)
    await failures.giveUp(await sending("Spring"), "UNCERTAIN", EMAIL_JOB_OUTDATED)
    const event = await prisma.event.findUniqueOrThrow({ where: { publicToken: "Spring" } })
    for (const user of ["alice", "bob"]) {
      expect(await bell.listForUser(user)).toEqual([
        expect.objectContaining({
          type: "EMAIL_DELIVERY",
          kind: "EMAIL_DELIVERY_ISSUE",
          applicationId: null,
          params: { eventId: event.id, eventName: event.name, participantName: "", count: 1 },
          readAt: null,
        }),
      ])
    }
    expect(await bell.listForUser("outsider")).toEqual([])
  })

  it("counts concurrent failures once per job and restarts only for the reader and event", async () => {
    const first = await sending("Summer")
    const second = await sending("Summer")
    await Promise.all([
      failures.giveUp(first, "FAILED", "Rejected"),
      failures.giveUp(second, "UNCERTAIN", "Timeout"),
    ])
    await failures.giveUp(first, "FAILED", "Rejected")
    const summer = async (user: string) =>
      (await bell.listForUser(user)).filter((row) => row.params.eventName === "Summer")
    const alerts = await summer("alice")
    expect(alerts).toMatchObject([{ params: { count: 2 }, readAt: null }])
    await bell.markRead("alice", alerts[0].id)
    await failures.giveUp(await sending("Summer"), "FAILED", "Rejected")
    expect(await summer("alice")).toMatchObject([
      { params: { count: 1 }, readAt: null },
      { id: alerts[0].id, params: { count: 2 }, readAt: expect.any(Date) },
    ])
    expect(await summer("bob")).toMatchObject([{ params: { count: 3 }, readAt: null }])
    await failures.giveUp(await sending("Autumn"), "FAILED", "Rejected")
    expect(
      (await bell.listForUser("alice")).filter((row) => row.params.eventName === "Autumn"),
    ).toMatchObject([{ params: { count: 1 }, readAt: null }])
    expect(await summer("alice")).toHaveLength(2)
  })

  it("clears the event alerts when an organizer loses access", async () => {
    await failures.giveUp(await sending("Camp"), "FAILED", "Rejected")
    const members = new OrganizersRepository(prisma)
    await new UnitOfWork(prisma).forOrganization(organizationId, (tx) =>
      members.removeMember(tx, organizationId, "alice"),
    )
    await failures.giveUp(await sending("Camp"), "FAILED", "Rejected")
    expect(await bell.listForUser("alice")).toEqual([])
    expect(await bell.listForUser("bob")).toMatchObject([{ params: { count: 2 } }])
  })

  it("rolls back both the job and the bell when releasing the reservation fails", async () => {
    const id = await sending("Winter")
    await expect(
      failures.giveUp(id, "FAILED", "Rejected", async () => {
        throw new Error("Reservation failed")
      }),
    ).rejects.toThrow("Reservation failed")
    expect(await prisma.emailJob.findUniqueOrThrow({ where: { id } })).toMatchObject({
      status: "SENDING",
      lastError: null,
    })
    expect(await bell.countUnread("alice")).toBe(0)
    expect(await bell.countUnread("bob")).toBe(0)
  })
})
