// US-28: an organizer changes the status of an application in a term by hand.
import { PrismaService } from "@/core/prisma/prisma.service"
import {
  allEmailsTo,
  api,
  connectTestPrisma,
  resetAndSeed,
  signIn,
} from "@/test/integration/test-api"

type Status = "CONFIRMED" | "WAITLISTED" | "CANCELLED"
type TermView = {
  termId: string
  roomName: string | null
  status: Status
  waitlistPosition: number | null
  allowedStatuses: Status[]
  history: { fromStatus: Status; toStatus: Status; changedByName: string | null }[]
}

describe("manual status change of an application in a term (integration)", () => {
  let prisma: PrismaService
  let cookie: string
  let foreignCookie: string
  let participantCookie: string
  let organizerId: string
  let organizationId: string
  let eventId: string
  let termId: string
  let counter = 0

  const addApplication = async (gender: "FEMALE" | "MALE", status: Status): Promise<string> => {
    const application = await prisma.application.create({
      data: {
        organizationId,
        eventId,
        accessToken: `us-28-${++counter}-${Date.now()}`,
        firstName: "Test",
        lastName: `Applicant${counter}`,
        birthDate: new Date("2010-01-01"),
        gender,
        email: `us28-${counter}@example.com`,
        consentAt: new Date(),
        terms: { create: [{ organizationId, termId, status, priceCzk: 1000 }] },
      },
    })
    return application.id
  }

  const change = (
    applicationId: string,
    body: Record<string, unknown>,
    auth: string | undefined = cookie,
    term = termId,
  ): Promise<Response> =>
    fetch(api(`/organizer/applications/${applicationId}/terms/${term}/status`), {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...(auth ? { Cookie: auth } : {}) },
      body: JSON.stringify(body),
    })
  const view = async (applicationId: string): Promise<TermView> => {
    const response = await fetch(api(`/organizer/applications/${applicationId}/terms`), {
      headers: { Cookie: cookie },
    })
    return ((await response.json()) as TermView[])[0]
  }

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
    organizationId = organizer.memberships[0].organizationId
    // One women's bed and one men's bed.
    const event = await prisma.event.create({
      data: {
        organizationId,
        name: "US-28",
        publicToken: "us-28-event",
        // Manual statuses by the organizer: the automatic mode fills a freed bed by itself (US-31).
        evaluationMode: "MANUAL",
        terms: {
          create: [
            {
              organizationId,
              number: 1,
              name: "T1",
              rooms: {
                create: [
                  { organizationId, name: "A", capacity: 1, gender: "FEMALE" },
                  { organizationId, name: "B", capacity: 1, gender: "MALE" },
                ],
              },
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

  it("applies a list decision atomically and sends one email for all selected terms", async () => {
    const event = await prisma.event.create({
      data: {
        organizationId,
        name: "List decisions",
        publicToken: "list-decisions",
        evaluationMode: "MANUAL",
      },
    })
    const terms = await Promise.all(
      ["Eligible term", "Full term", "Unselected term"].map((name, index) =>
        prisma.term.create({
          data: {
            organizationId,
            eventId: event.id,
            number: index + 1,
            name,
            startsOn: new Date("2099-07-01"),
            endsOn: new Date("2099-07-08"),
            priceCzk: 1000,
            ...(index === 0 && {
              rooms: {
                create: { organizationId, name: "Free bed", capacity: 1, gender: "FEMALE" },
              },
            }),
          },
        }),
      ),
    )
    const email = "list-decisions@example.com"
    const applicant = await prisma.application.create({
      data: {
        organizationId,
        eventId: event.id,
        accessToken: "list-decision-test",
        firstName: "List",
        lastName: "Applicant",
        birthDate: new Date("2010-01-01"),
        gender: "FEMALE",
        email,
        consentAt: new Date(),
        terms: {
          create: terms.map((term, index) => ({
            organizationId,
            termId: term.id,
            status: index === 0 ? "WAITLISTED" : "TO_EVALUATE",
            priceCzk: 1000,
          })),
        },
      },
    })
    const selection = [
      { termId: terms[0].id, expectedFrom: "WAITLISTED" },
      { termId: terms[1].id, expectedFrom: "TO_EVALUATE" },
    ]
    const decide = (selected: Record<string, unknown>[], auth = cookie) =>
      fetch(api(`/organizer/applications/${applicant.id}/terms/decision`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: auth },
        body: JSON.stringify({ status: "CONFIRMED", terms: selected }),
      })
    const state = () =>
      prisma.applicationTerm.findMany({
        where: { applicationId: applicant.id },
        orderBy: { term: { number: "asc" } },
        include: { statusChanges: true },
      })

    expect((await decide(selection, foreignCookie)).status).toBe(403)
    expect((await decide(selection, participantCookie)).status).toBe(403)
    expect((await decide([selection[0], selection[0]])).status).toBe(400)

    const rejected = await decide(selection)
    expect(rejected.status).toBe(409)
    await expect(rejected.json()).resolves.toMatchObject({ code: "CAPACITY_EXCEEDED" })
    expect((await state()).map((term) => term.status)).toEqual([
      "WAITLISTED",
      "TO_EVALUATE",
      "TO_EVALUATE",
    ])
    expect((await state()).flatMap((term) => term.statusChanges)).toHaveLength(0)
    expect(allEmailsTo(email)).toHaveLength(0)

    const consent = [selection[0], { ...selection[1], confirmOverCapacity: true }]
    await prisma.event.update({ where: { id: event.id }, data: { evaluationMode: "AUTOMATIC" } })
    expect((await decide(consent)).status).toBe(409)
    await prisma.event.update({ where: { id: event.id }, data: { evaluationMode: "MANUAL" } })
    expect((await decide(consent)).status).toBe(204)
    const changed = await state()
    expect(changed.map((term) => term.status)).toEqual(["CONFIRMED", "CONFIRMED", "TO_EVALUATE"])
    expect(changed.flatMap((term) => term.statusChanges.map((entry) => entry.changedById))).toEqual(
      [organizerId, organizerId],
    )
    expect((await decide(consent)).status).toBe(409)
    expect(allEmailsTo(email)).toHaveLength(1)
  })

  it("uses the same positions as the list for gendered and shared term queues", async () => {
    const first = await addApplication("FEMALE", "WAITLISTED")
    const man = await addApplication("MALE", "WAITLISTED")
    const second = await addApplication("FEMALE", "WAITLISTED")
    const confirmed = await addApplication("FEMALE", "CONFIRMED")
    const compare = async (expected: number[]) => {
      const response = await fetch(api(`/organizer/events/${eventId}/applications`), {
        headers: { Cookie: cookie },
      })
      expect(response.status).toBe(200)
      const list = (await response.json()) as {
        id: string
        terms: { id: string; waitlistPosition: number | null }[]
      }[]
      for (const [index, id] of [first, man, second].entries()) {
        const detail = await view(id)
        expect(detail.waitlistPosition).toBe(expected[index])
        expect(detail.waitlistPosition).toBe(
          list.find((row) => row.id === id)?.terms.find((term) => term.id === termId)
            ?.waitlistPosition,
        )
      }
      expect((await view(confirmed)).waitlistPosition).toBeNull()
    }
    await compare([1, 1, 2])
    await prisma.term.update({ where: { id: termId }, data: { roomMode: "SHARED" } })
    await compare([1, 2, 3])
    await prisma.applicationTerm.update({
      where: { applicationId_termId: { applicationId: first, termId } },
      data: { status: "CONFIRMED" },
    })
    expect((await view(first)).waitlistPosition).toBeNull()
    expect((await view(second)).waitlistPosition).toBe(2)
    await prisma.term.update({ where: { id: termId }, data: { roomMode: "GENDERED" } })
    await prisma.application.deleteMany({ where: { id: { in: [first, man, second, confirmed] } } })
  })

  it("confirms a waitlisted application into a free bed and logs who, when and from-to", async () => {
    const id = await addApplication("FEMALE", "WAITLISTED")
    expect((await change(id, { status: "CONFIRMED" })).status).toBe(204)

    const term = await view(id)
    expect(term.status).toBe("CONFIRMED")
    expect(term.allowedStatuses).toEqual(["WAITLISTED", "CANCELLED"])
    expect(term.history).toEqual([
      {
        id: expect.any(String),
        kind: "STATUS_CHANGED",
        fromStatus: "WAITLISTED",
        toStatus: "CONFIRMED",
        changedByName: expect.any(String),
        changedAt: expect.any(String),
      },
    ])
    const log = await prisma.applicationTermStatusChange.findFirstOrThrow({
      where: { applicationTerm: { applicationId: id } },
    })
    expect(log.changedById).toBe(organizerId)
    expect(log.createdAt).toBeInstanceOf(Date)
  })

  it("warns instead of confirming beyond the free beds and confirms knowingly on request", async () => {
    // The only women's bed is taken by the first test.
    const id = await addApplication("FEMALE", "WAITLISTED")
    const response = await change(id, { status: "CONFIRMED" })
    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ code: "CAPACITY_EXCEEDED" })
    expect((await view(id)).status).toBe("WAITLISTED")
    expect(
      await prisma.applicationTermStatusChange.count({
        where: { applicationTerm: { applicationId: id } },
      }),
    ).toBe(0)

    expect((await change(id, { status: "CONFIRMED", confirmOverCapacity: true })).status).toBe(204)
    expect((await view(id)).status).toBe("CONFIRMED")
  })

  it("cancels a confirmed application and a waitlisted one, which then frees the bed", async () => {
    const confirmed = await addApplication("MALE", "CONFIRMED")
    const waitlisted = await addApplication("MALE", "WAITLISTED")
    expect((await change(waitlisted, { status: "CONFIRMED" })).status).toBe(409)

    expect((await change(confirmed, { status: "CANCELLED" })).status).toBe(204)
    expect((await view(confirmed)).allowedStatuses).toEqual([])
    expect((await change(waitlisted, { status: "CONFIRMED" })).status).toBe(204)
  })

  it("moves a confirmed application to the waitlist", async () => {
    const id = await addApplication("MALE", "CONFIRMED")

    expect((await change(id, { status: "WAITLISTED" })).status).toBe(204)
    expect((await view(id)).status).toBe("WAITLISTED")
  })

  it.each(["AUTOMATIC", "MANUAL"] as const)(
    "enforces D-077 in %s mode, including payment committed before the application lock",
    async (evaluationMode) => {
      await prisma.event.update({ where: { id: eventId }, data: { evaluationMode } })
      for (const [priceCzk, paidCzk, allowed] of [
        [1000, 1000, false],
        [1000, 1200, false],
        [0, 0, false],
        [1000, 900, true],
      ] as const) {
        const id = await addApplication("MALE", "CONFIRMED")
        const applicationTerm = await prisma.applicationTerm.findUniqueOrThrow({
          where: { applicationId_termId: { applicationId: id, termId } },
        })
        await prisma.applicationTerm.update({
          where: { id: applicationTerm.id },
          data: { priceCzk },
        })
        let request: Promise<Response> | undefined
        await prisma.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT id FROM application WHERE id = ${id} FOR UPDATE`
          if (paidCzk)
            await tx.payment.create({
              data: {
                organizationId,
                applicationTermId: applicationTerm.id,
                receiptId: `us129-${id}`,
                amountCzk: paidCzk,
                recordedById: organizerId,
              },
            })
          request = change(id, { status: "WAITLISTED" })
          let waiting = false
          for (let attempt = 0; attempt < 40; attempt++) {
            const [activity] = await prisma.$queryRaw<{ waiting: boolean }[]>`SELECT EXISTS (
              SELECT 1 FROM pg_stat_activity WHERE datname = current_database()
              AND wait_event_type = 'Lock'
              AND query LIKE 'SELECT id FROM application WHERE id = %'
            ) AS waiting`
            if (activity.waiting) {
              waiting = true
              break
            }
            await new Promise((resolve) => setTimeout(resolve, 25))
          }
          expect(waiting).toBe(true)
        })
        expect((await request!).status).toBe(allowed ? 204 : 409)
        const result = await view(id)
        expect(result.status).toBe(allowed ? "WAITLISTED" : "CONFIRMED")
        if (!allowed) expect(result.allowedStatuses).not.toContain("WAITLISTED")
      }
    },
  )

  it("rejects changes the state diagram does not have", async () => {
    const confirmed = await addApplication("MALE", "CONFIRMED")
    const cancelled = await addApplication("MALE", "CANCELLED")

    for (const [id, status] of [
      [confirmed, "CONFIRMED"],
      [cancelled, "CONFIRMED"],
      [cancelled, "CANCELLED"],
    ] as const) {
      const response = await change(id, { status })
      expect(response.status).toBe(409)
      expect(await response.json()).toMatchObject({ code: "INVALID_STATUS_TRANSITION" })
    }
  })

  it("validates the body and the term", async () => {
    const id = await addApplication("MALE", "CONFIRMED")
    expect((await change(id, { status: "ARCHIVED" })).status).toBe(400)
    expect((await change(id, {})).status).toBe(400)
    expect((await change(id, { status: "CANCELLED" }, cookie, "missing-term")).status).toBe(404)
  })

  it("requires an organizer of the application's organization", async () => {
    const id = await addApplication("MALE", "CONFIRMED")
    expect((await change(id, { status: "CANCELLED" }, "")).status).toBe(401)
    expect((await change(id, { status: "CANCELLED" }, participantCookie)).status).toBe(403)
    expect((await change(id, { status: "CANCELLED" }, foreignCookie)).status).toBe(403)
    expect((await view(id)).status).toBe("CONFIRMED")

    const read = await fetch(api(`/organizer/applications/${id}/terms`), {
      headers: { Cookie: foreignCookie },
    })
    expect(read.status).toBe(403)
  })
  it("reports only the room assigned to this application in the term", async () => {
    const assigned = await addApplication("FEMALE", "CONFIRMED")
    const unassigned = await addApplication("FEMALE", "CONFIRMED")
    const applicationTerm = await prisma.applicationTerm.findUniqueOrThrow({
      where: { applicationId_termId: { applicationId: assigned, termId } },
    })
    const room = await prisma.room.findFirstOrThrow({ where: { termId, gender: "FEMALE" } })
    await prisma.roomAssignment.create({
      data: { organizationId, applicationTermId: applicationTerm.id, roomId: room.id },
    })

    expect(await view(assigned)).toMatchObject({ termId, roomName: room.name })
    expect(await view(unassigned)).toMatchObject({ termId, roomName: null })
  })
})
