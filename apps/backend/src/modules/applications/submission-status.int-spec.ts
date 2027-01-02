// US-25: the page after sending is reached by the secret access token and shows every
// participant of the submission, never a place in the queue.
import { createHmac } from "node:crypto"
import { PrismaService } from "@/core/prisma/prisma.service"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

type Gender = "FEMALE" | "MALE"
type StatusBody = {
  email: string
  isNewAccount: boolean
  applications: {
    id: string
    firstName: string
    code: string
    variableSymbol: string
    terms: { status: string }[]
    paymentStatus: string
    payment: {
      summary: { variableSymbol: string; payableCzk: number }
      bankAccount: string
      terms: { termNumber: number; variableSymbol: string; paymentDeadline: string | null }[]
    } | null
  }[]
}

describe("submission status (integration)", () => {
  let prisma: PrismaService
  let publicToken: string
  let termIds: string[]
  let counter = 0

  const participant = (firstName: string, gender: Gender, terms: string[]): object => ({
    firstName,
    lastName: "Test",
    birthDate: "2014-05-18",
    gender,
    termIds: terms,
  })

  const post = (participants: object[]): Promise<Response> =>
    fetch(api(`/public/events/${publicToken}/applications`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: `status-${++counter}@example.com`,
        consent: true,
        participants,
      }),
    })
  const submit = async (participants: object[]): Promise<{ accessToken: string }> => {
    const response = await post(participants)
    expect(response.status).toBe(201)
    return response.json()
  }

  const status = (accessToken: string): Promise<Response> =>
    fetch(api(`/public/applications/${accessToken}`))

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    const organization = await prisma.organization.findFirstOrThrow({
      where: { name: "Letní kemp z. s." },
    })
    publicToken = "us-25-event"
    const event = await prisma.event.create({
      data: {
        organizationId: organization.id,
        name: "US-25",
        publicToken,
        registrationLaunchedAt: new Date(),
        terms: {
          create: ["T1", "T2"].map((name, index) => ({
            organizationId: organization.id,
            number: index + 1,
            name,
            // One women's bed and one men's bed in every term.
            rooms: {
              create: [
                { organizationId: organization.id, name: "A", capacity: 1, gender: "FEMALE" },
                { organizationId: organization.id, name: "B", capacity: 1, gender: "MALE" },
              ],
            },
            startsOn: new Date(`2027-07-0${index + 1}`),
            endsOn: new Date(`2027-07-0${index + 2}`),
            priceCzk: 1000 * (index + 1),
          })),
        },
      },
      include: { terms: { orderBy: { name: "asc" } } },
    })
    termIds = event.terms.map((term) => term.id)
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("returns every participant of the submission and what each of them pays, without auth", async () => {
    const [t1, t2] = termIds
    const { accessToken } = await submit([
      participant("Jana", "FEMALE", [t1]),
      participant("Matěj", "MALE", [t1, t2]),
    ])

    const response = await status(accessToken)
    const body = (await response.json()) as StatusBody

    expect(response.status).toBe(200)
    expect(body.isNewAccount).toBe(true)
    expect(body.applications.map((a) => a.firstName)).toEqual(["Jana", "Matěj"])
    expect(body.applications.every((a) => a.id.length > 0)).toBe(true)
    expect(body.applications.map((a) => a.payment)).toMatchObject([
      { bankAccount: "2900123456/2010", summary: { payableCzk: 1000 } },
      { bankAccount: "2900123456/2010", summary: { payableCzk: 3000 } },
    ])
    // A symbol per confirmed term next to the summary one (US-137).
    const [first] = body.applications
    expect(first.payment?.terms).toHaveLength(1)
    expect(first.payment?.terms[0].variableSymbol).toBe(
      String(Number(first.variableSymbol) + first.payment!.terms[0].termNumber),
    )
    // Every application pays under its own variable symbol; nothing is summed.
    const [jana, matej] = body.applications
    expect(jana.payment?.summary.variableSymbol).toBe(jana.variableSymbol)
    expect(matej.payment?.summary.variableSymbol).toBe(matej.variableSymbol)
    expect(jana.variableSymbol).not.toBe(matej.variableSymbol)
    expect(jana.paymentStatus).toBe("UNPAID")
    expect(jana.code).toMatch(/^U-\d{4}$/)
  })

  it("gives the due date the applicant sees after signing in (D-363)", async () => {
    const organization = await prisma.organization.findFirstOrThrow({
      where: { name: "Letní kemp z. s." },
    })
    const event = await prisma.event.create({
      data: {
        organizationId: organization.id,
        name: "Due date",
        publicToken: "due-date-event",
        registrationLaunchedAt: new Date(),
        terms: {
          create: {
            organizationId: organization.id,
            number: 1,
            name: "T1",
            rooms: {
              create: [{ organizationId: organization.id, name: "A", capacity: 1, gender: "MALE" }],
            },
            startsOn: new Date("2027-07-01"),
            endsOn: new Date("2027-07-02"),
            priceCzk: 1000,
          },
        },
      },
      include: { terms: true },
    })
    const created = await fetch(api("/public/events/due-date-event/applications"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "due-date@example.com",
        consent: true,
        participants: [participant("Dana", "MALE", [event.terms[0].id])],
      }),
    })
    expect(created.status).toBe(201)
    const { accessToken } = (await created.json()) as { accessToken: string }
    const [shown] = ((await (await status(accessToken)).json()) as StatusBody).applications
    expect(shown.payment?.terms[0].paymentDeadline).toEqual(expect.any(String))

    const application = await prisma.application.findUniqueOrThrow({
      where: { accessToken },
      include: { user: true },
    })
    // The account has no password yet; the signed-in view is what this test compares with.
    await prisma.user.update({
      where: { id: application.user!.id },
      data: { mustSetPassword: false },
    })
    const token = `session-due-${application.id}`
    const now = new Date()
    await prisma.session.create({
      data: {
        id: token,
        token,
        userId: application.user!.id,
        expiresAt: new Date(now.getTime() + 3_600_000),
        createdAt: now,
        updatedAt: now,
      },
    })
    const signature = encodeURIComponent(
      createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "")
        .update(token)
        .digest("base64"),
    )
    const mine = await fetch(api(`/participant/applications/${application.id}`), {
      headers: { Cookie: `better-auth.session_token=${token}.${signature}` },
    })
    expect(mine.status).toBe(200)
    const detail = (await mine.json()) as {
      paymentDetails: { terms: { paymentDeadline: string | null }[] }
    }

    expect(detail.paymentDetails.terms[0].paymentDeadline).toBe(
      shown.payment?.terms[0].paymentDeadline,
    )
  })

  it("has no due date for a waitlisted application", async () => {
    // Its own event with one women's bed, taken first: the test does not depend on the others.
    const organization = await prisma.organization.findFirstOrThrow({
      where: { name: "Letní kemp z. s." },
    })
    const event = await prisma.event.create({
      data: {
        organizationId: organization.id,
        name: "Waitlist",
        publicToken: "waitlist-due-event",
        registrationLaunchedAt: new Date(),
        terms: {
          create: {
            organizationId: organization.id,
            number: 1,
            name: "T1",
            rooms: {
              create: [
                { organizationId: organization.id, name: "A", capacity: 1, gender: "FEMALE" },
              ],
            },
            startsOn: new Date("2027-07-01"),
            endsOn: new Date("2027-07-02"),
            priceCzk: 1000,
          },
        },
      },
      include: { terms: true },
    })
    const apply = async (firstName: string, email: string): Promise<{ accessToken: string }> => {
      const response = await fetch(api("/public/events/waitlist-due-event/applications"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          consent: true,
          participants: [participant(firstName, "FEMALE", [event.terms[0].id])],
        }),
      })
      expect(response.status).toBe(201)
      return response.json()
    }
    await apply("Jana", "waitlist-first@example.com")
    const { accessToken } = await apply("Wanda", "waitlist-second@example.com")
    const [shown] = ((await (await status(accessToken)).json()) as StatusBody).applications

    expect(shown.terms[0].status).toBe("WAITLISTED")
    expect(shown.payment).toBeNull()
  })

  it("opens from the token of any participant and does not mix in other submissions", async () => {
    const [, t2] = termIds
    const first = await submit([participant("Eva", "FEMALE", [t2])])
    await submit([participant("Jiná", "MALE", [t2])])
    const own = (await (await status(first.accessToken)).json()) as StatusBody
    expect(own.applications.map((a) => a.firstName)).toEqual(["Eva"])
  })

  it("shows no payment details and no queue position when everything is waitlisted", async () => {
    const [t1] = termIds
    // The women's bed of T1 is taken by Jana above.
    const { accessToken } = await submit([participant("Zuzana", "FEMALE", [t1])])

    const raw = await (await status(accessToken)).text()
    const body = JSON.parse(raw) as StatusBody

    expect(body.applications[0].terms.map((t) => t.status)).toEqual(["WAITLISTED"])
    expect(body.applications[0].payment).toBeNull()
    expect(body.applications[0].paymentStatus).toBe("NOTHING_DUE")
    expect(raw).not.toMatch(/position|queue|order/i)
  })

  it("stores optional pronouns per participant and restricts organizer access to the organization", async () => {
    const [t1] = termIds
    const { accessToken } = await submit([
      { ...participant("Alex", "MALE", [t1]), pronouns: "  oni / jejich  " },
      participant("Robin", "FEMALE", [t1]),
      { ...participant("Dany", "FEMALE", [t1]), pronouns: "   " },
    ])
    const { applications } = (await (await status(accessToken)).json()) as StatusBody
    expect(applications.map(({ firstName }) => firstName)).toEqual(["Alex", "Robin", "Dany"])
    const ownCookie = await signIn("organizator@example.com", "password1")
    const foreignCookie = await signIn("organizator2@example.com", "password2")

    for (const [index, pronouns] of ["oni / jejich", null, null].entries()) {
      const { id, firstName } = applications[index]
      const detail = api(`/organizer/applications/${id}/payments`)
      const allowed = await fetch(detail, { headers: { Cookie: ownCookie } })
      expect(allowed.status).toBe(200)
      expect(await allowed.json()).toMatchObject({ firstName, pronouns })
      const denied = await fetch(detail, { headers: { Cookie: foreignCookie } })
      expect(denied.status).toBe(403)
      expect(await denied.text()).not.toContain("oni / jejich")
    }
  })

  it("rejects pronouns longer than 100 characters without saving any participant", async () => {
    const [t1] = termIds
    const initial = await prisma.application.count({ where: { event: { publicToken } } })
    const response = await post([
      participant("Ari", "MALE", [t1]),
      { ...participant("Sam", "FEMALE", [t1]), pronouns: "x".repeat(101) },
    ])
    expect(response.status).toBe(400)
    expect(await prisma.application.count({ where: { event: { publicToken } } })).toBe(initial)
  })

  it("answers an unknown token with 404 and the NOT_FOUND code", async () => {
    const response = await status("unknown-token")

    expect(response.status).toBe(404)
    expect(await response.json()).toMatchObject({ statusCode: 404, code: "NOT_FOUND" })
  })
})
