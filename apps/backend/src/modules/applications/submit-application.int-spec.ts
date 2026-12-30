// US-27: submitting an application evaluates every term by free beds, also under concurrency.
import { PrismaEmailJobRepository } from "@/core/email/queue/prisma-email-job.repository"
import { PrismaService } from "@/core/prisma/prisma.service"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { ApplicationsRepository } from "@/modules/applications/repositories/applications.repository"
import {
  api,
  connectTestPrisma,
  latestEmailTo,
  nextTermNumber,
  resetAndSeed,
} from "@/test/integration/test-api"

type Gender = "FEMALE" | "MALE"
type SubmitBody = {
  accessToken: string
  applications: { number: number; terms: { termId: string; status: string }[] }[]
}

describe("submit application (integration)", () => {
  let prisma: PrismaService
  let publicToken: string
  let termIds: string[]
  let eventId: string
  let counter = 0
  let participantCounter = 0

  // Every call is a different person — the same name and birth date on the same term is a duplicate (US-23).
  const participant = (gender: Gender, terms: string[]): object => ({
    firstName: "Test",
    lastName: `Participant${++participantCounter}`,
    birthDate: "2014-05-18",
    gender,
    termIds: terms,
  })

  const submit = (
    participants: object[],
    email = `applicant-${++counter}@example.com`,
  ): Promise<Response> =>
    fetch(api(`/public/events/${publicToken}/applications`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, consent: true, participants }),
    })

  const statusesIn = async (termId: string, gender: Gender): Promise<string[]> => {
    const rows = await prisma.applicationTerm.findMany({
      where: { termId, application: { gender, eventId } },
    })
    return rows.map((row) => row.status)
  }

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    const organization = await prisma.organization.findFirstOrThrow()
    publicToken = "us-27-event"
    const event = await prisma.event.create({
      data: {
        organizationId: organization.id,
        name: "US-27",
        publicToken,
        registrationLaunchedAt: new Date(),
        terms: {
          create: ["T1", "T2"].map((name, index) => ({
            organizationId: organization.id,
            number: index + 1,
            name,
            // 2 women's beds, 1 men's bed in every term.
            rooms: {
              create: [
                { organizationId: organization.id, name: "A", capacity: 2, gender: "FEMALE" },
                { organizationId: organization.id, name: "B", capacity: 1, gender: "MALE" },
              ],
            },
            startsOn: new Date(`2027-07-0${index + 1}`),
            endsOn: new Date(`2027-07-0${index + 2}`),
            priceCzk: 1000,
          })),
        },
      },
      include: { terms: { orderBy: { name: "asc" } } },
    })
    eventId = event.id
    termIds = event.terms.map((term) => term.id)
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("omits a term from its first Prague day and rejects a mixed submission without creating an account", async () => {
    const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } })
    const today = todayInPrague(new Date())
    const term = await prisma.term.create({
      data: {
        organizationId: event.organizationId,
        eventId,
        number: await nextTermNumber(prisma, eventId),
        name: "Starts today",
        startsOn: today,
        endsOn: today,
        priceCzk: 1000,
        rooms: { create: [{ organizationId: event.organizationId, name: "Room", capacity: 4 }] },
      },
    })
    const response = await fetch(api(`/public/events/${publicToken}`))
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ terms: termIds.map((id) => ({ id })) })

    const email = "started-term@example.com"
    const result = await submit(
      [participant("FEMALE", [termIds[0]]), participant("MALE", [term.id, termIds[1]])],
      email,
    )
    expect(result.status).toBe(409)
    expect(await result.json()).toMatchObject({ code: "TERM_STARTED" })
    expect(await prisma.user.count({ where: { email } })).toBe(0)
    expect(await prisma.application.count({ where: { email } })).toBe(0)
  })

  it("confirms while beds are free, saves the rest as waitlisted and freezes the price", async () => {
    const [t1] = termIds
    const results: SubmitBody[] = []
    for (let i = 0; i < 3; i++) {
      const response = await submit([participant("FEMALE", [t1])])
      expect(response.status).toBe(201)
      results.push((await response.json()) as SubmitBody)
    }

    expect(results.map((body) => body.applications[0].terms[0].status)).toEqual([
      "CONFIRMED",
      "CONFIRMED",
      "WAITLISTED",
    ])
    const stored = await prisma.applicationTerm.findFirstOrThrow({
      where: { application: { number: results[2].applications[0].number } },
    })
    expect(stored).toMatchObject({ status: "WAITLISTED", priceCzk: 1000 })
  })

  it("evaluates each term of one participant separately", async () => {
    const [t1, t2] = termIds
    // T1 women's beds are taken by the previous test; T2 is empty.
    const response = await submit([participant("FEMALE", [t1, t2])])
    const body = (await response.json()) as SubmitBody

    expect(Object.fromEntries(body.applications[0].terms.map((t) => [t.termId, t.status]))).toEqual(
      { [t1]: "WAITLISTED", [t2]: "CONFIRMED" },
    )
  })

  it("uses the capacity of the participant's gender", async () => {
    const [t1] = termIds
    const body = (await (await submit([participant("MALE", [t1])])).json()) as SubmitBody
    expect(body.applications[0].terms[0].status).toBe("CONFIRMED")
  })

  it("stores one application per participant of a submission, each taking a bed", async () => {
    const [, t2] = termIds
    // T2: one women's bed left (one taken above), one men's bed.
    const body = (await (
      await submit([participant("FEMALE", [t2]), participant("FEMALE", [t2])])
    ).json()) as SubmitBody

    expect(body.applications.map((application) => application.terms[0].status)).toEqual([
      "CONFIRMED",
      "WAITLISTED",
    ])
  })

  it("never exceeds the capacity when many applications arrive at once", async () => {
    const [t1, t2] = termIds
    // Fresh state for the term pair: wipe this event's applications.
    await prisma.application.deleteMany({ where: { eventId } })

    const responses = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        submit([participant(i % 2 === 0 ? "FEMALE" : "MALE", i % 3 === 0 ? [t2, t1] : [t1, t2])]),
      ),
    )
    expect(responses.map((response) => response.status)).toEqual(Array(12).fill(201))

    for (const termId of termIds) {
      const women = await statusesIn(termId, "FEMALE")
      const men = await statusesIn(termId, "MALE")
      expect(women).toHaveLength(6)
      expect(women.filter((status) => status === "CONFIRMED")).toHaveLength(2)
      expect(men).toHaveLength(6)
      expect(men.filter((status) => status === "CONFIRMED")).toHaveLength(1)
    }
  })

  it("rejects a term of another event and an impossible birth date", async () => {
    const other = await prisma.term.findFirstOrThrow({ where: { eventId: { not: eventId } } })
    expect((await submit([participant("MALE", [other.id])])).status).toBe(400)
    const bad = { ...participant("MALE", [termIds[0]]), birthDate: "2014-02-30" }
    expect((await submit([bad])).status).toBe(400)
  })

  it("rejects more than 10 participants and names over 100 characters", async () => {
    const before = await prisma.application.count({ where: { eventId } })
    const eleven = Array.from({ length: 11 }, () => participant("FEMALE", [termIds[0]]))
    expect((await submit(eleven)).status).toBe(400)
    const longName = { ...participant("FEMALE", [termIds[0]]), lastName: "x".repeat(101) }
    expect((await submit([longName])).status).toBe(400)
    expect(await prisma.application.count({ where: { eventId } })).toBe(before)
  })

  it("queues the confirmation with the application and sends it from the queue", async () => {
    const email = `queued-${++counter}@example.com`
    const response = await submit([participant("FEMALE", [termIds[0]])], email)
    expect(response.status).toBe(201)
    const { applications } = (await response.json()) as SubmitBody

    const application = await prisma.application.findFirstOrThrow({
      where: { eventId, email, number: applications[0].number },
    })
    expect(
      await prisma.emailJob.findMany({ where: { applicationId: application.id } }),
    ).toMatchObject([
      {
        template: "SUBMISSION_CONFIRMATION",
        recipient: email,
        dedupeKey: `submission-confirmation:${application.id}`,
      },
    ])
    expect((await latestEmailTo(email))?.subject).toContain("US-27")
  })

  it("confirms nothing in a term cancelled after the event was read", async () => {
    const term = await prisma.term.create({
      data: {
        organizationId: (await prisma.event.findUniqueOrThrow({ where: { id: eventId } }))
          .organizationId,
        eventId,
        number: await nextTermNumber(prisma, eventId),
        name: "Cancelled meanwhile",
        startsOn: new Date("2027-08-01"),
        endsOn: new Date("2027-08-02"),
        priceCzk: 1000,
        cancelledAt: new Date(),
      },
    })
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "ucastnik@example.com" } })
    const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } })
    const evaluate = jest.fn()

    await expect(
      new ApplicationsRepository(prisma, new PrismaEmailJobRepository(prisma)).saveEvaluated(
        event,
        [
          {
            firstName: "Late",
            lastName: "Applicant",
            birthDate: "2014-05-18",
            gender: "FEMALE",
            termIds: [term.id],
            email: "late@example.com",
            locale: "en",
            userId: user.id,
            consentAt: new Date(),
            accessToken: "cancelled-meanwhile",
          },
        ],
        evaluate,
        () => ({ template: "SUBMISSION_CONFIRMATION", data: {} as never }),
      ),
    ).rejects.toMatchObject({ status: 400 })
    expect(evaluate).not.toHaveBeenCalled()
    expect(await prisma.applicationTerm.count({ where: { termId: term.id } })).toBe(0)
  })

  describe("duplicate participant (US-23)", () => {
    const person = (termIds: string[], overrides: object = {}): object => ({
      firstName: "Jan",
      lastName: "Novák",
      birthDate: "2013-03-09",
      gender: "MALE",
      termIds,
      ...overrides,
    })
    const countByName = (lastName: string): Promise<number> =>
      prisma.application.count({ where: { eventId, lastName: { equals: lastName } } })

    beforeAll(async () => {
      await prisma.application.deleteMany({ where: { eventId } })
    })

    it("rejects the same participant on the same term, even with another e-mail", async () => {
      const [t1] = termIds
      expect((await submit([person([t1])], "first@example.com")).status).toBe(201)

      const second = await submit([person([t1])], "second@example.com")
      expect(second.status).toBe(409)
      expect(await second.json()).toMatchObject({
        code: "APPLICATION_DUPLICATE",
        params: { participantIndex: "0", termId: t1, participant: "Jan Novák", term: "T1" },
      })
      expect(await countByName("Novák")).toBe(1)
      // A rejected submission must not leave a participant account behind.
      expect(await prisma.user.count({ where: { email: "second@example.com" } })).toBe(0)
    })

    it("ignores case, diacritics and extra spaces in the name", async () => {
      const [t1] = termIds
      const response = await submit([person([t1], { firstName: " JAN ", lastName: "novak" })])
      expect(response.status).toBe(409)
    })

    it("does not count a cancelled term as a duplicate (US-28)", async () => {
      const [, t2] = termIds
      const cancelled = person([t2], { firstName: "Zdena", lastName: "Zrušená", gender: "FEMALE" })
      expect((await submit([cancelled])).status).toBe(201)
      expect((await submit([cancelled])).status).toBe(409)

      await prisma.applicationTerm.updateMany({
        where: { termId: t2, application: { eventId, firstName: "Zdena" } },
        data: { status: "CANCELLED" },
      })

      expect((await submit([cancelled])).status).toBe(201)
    })

    it("allows the same participant on another term and other people on the same term", async () => {
      const [t1, t2] = termIds
      expect((await submit([person([t2])])).status).toBe(201)
      expect((await submit([person([t1], { firstName: "Petr" })])).status).toBe(201)
      expect((await submit([person([t1], { birthDate: "2013-03-10" })])).status).toBe(201)
    })

    it("rejects a repeated participant and accepts the group after correcting the second selection", async () => {
      const [t1, t2] = termIds
      const before = await prisma.application.count({ where: { eventId } })
      const email = "corrected-group@example.com"
      const eva = (terms: string[]): object => person(terms, { firstName: "Eva", gender: "FEMALE" })
      const response = await submit([eva([t2]), eva([t1, t2])], email)
      expect(response.status).toBe(409)
      expect(await response.json()).toMatchObject({
        code: "APPLICATION_DUPLICATE",
        params: { participantIndex: "1", termId: t2, participant: "Eva Novák", term: "T2" },
      })
      expect(await prisma.application.count({ where: { eventId } })).toBe(before)

      const corrected = await submit([eva([t2]), eva([t1])], email)
      expect(corrected.status).toBe(201)
      const { applications } = (await corrected.json()) as SubmitBody
      expect(
        applications.map((application) => application.terms.map((term) => term.termId)),
      ).toEqual([[t2], [t1]])
      expect(await prisma.application.count({ where: { eventId } })).toBe(before + 2)
    })

    it("lets only one of many concurrent identical submissions through and leaves no account of the rest", async () => {
      const [t1, t2] = termIds
      const emails = Array.from({ length: 6 }, (_, i) => `race-${i}@example.com`)
      const responses = await Promise.all(
        emails.map((email) =>
          submit([person([t1, t2], { firstName: "Karel", lastName: "Souběžný" })], email),
        ),
      )
      expect(responses.map((response) => response.status).sort()).toEqual([
        201, 409, 409, 409, 409, 409,
      ])
      expect(await countByName("Souběžný")).toBe(1)
      // Only the e-mail of the stored application has an account.
      const accounts = await prisma.user.findMany({ where: { email: { in: emails } } })
      expect(accounts).toHaveLength(1)
      expect(await prisma.application.count({ where: { userId: accounts[0].id } })).toBe(1)
    })
  })

  it("answers an unknown link with 404 and an organizer's e-mail with a generic 400", async () => {
    const unknown = await fetch(api("/public/events/does-not-exist/applications"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "a@example.com",
        consent: true,
        participants: [participant("MALE", [termIds[0]])],
      }),
    })
    expect(unknown.status).toBe(404)

    const organizer = await submit([participant("MALE", [termIds[0]])], "organizator@example.com")
    // Same answer as invalid input, so the form doesn't reveal organizer e-mails.
    expect(organizer.status).toBe(400)
    expect(((await organizer.json()) as { code: string }).code).toBe("VALIDATION_FAILED")
  })

  it("in the manual mode leaves every term to evaluate, takes no bed and owes nothing (US-102)", async () => {
    const organization = await prisma.organization.findFirstOrThrow()
    const manualToken = "us-102-event"
    const manual = await prisma.event.create({
      data: {
        organizationId: organization.id,
        name: "US-102",
        publicToken: manualToken,
        registrationLaunchedAt: new Date(),
        evaluationMode: "MANUAL",
        terms: {
          create: [
            {
              organizationId: organization.id,
              number: 1,
              name: "M1",
              // One bed only: the automatic mode would waitlist the second participant.
              rooms: {
                create: [
                  { organizationId: organization.id, name: "A", capacity: 1, gender: "FEMALE" },
                ],
              },
              startsOn: new Date("2027-08-01"),
              endsOn: new Date("2027-08-02"),
              priceCzk: 1000,
            },
          ],
        },
      },
      include: { terms: true },
    })
    const [term] = manual.terms
    const bodies: SubmitBody[] = []
    for (let i = 0; i < 2; i++) {
      const response = await fetch(api(`/public/events/${manualToken}/applications`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: `manual-${i}-${Date.now()}@example.com`,
          consent: true,
          participants: [participant("FEMALE", [term.id])],
        }),
      })
      expect(response.status).toBe(201)
      bodies.push((await response.json()) as SubmitBody)
    }

    expect(bodies.map((body) => body.applications[0].terms[0].status)).toEqual([
      "TO_EVALUATE",
      "TO_EVALUATE",
    ])
    const stored = await prisma.applicationTerm.findMany({ where: { termId: term.id } })
    expect(stored.map((row) => row.status)).toEqual(["TO_EVALUATE", "TO_EVALUATE"])
    expect(stored.every((row) => row.priceCzk === 1000)).toBe(true)
  })
})
