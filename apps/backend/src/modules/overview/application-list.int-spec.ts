import { randomUUID } from "node:crypto"
import { PrismaService } from "@/core/prisma/prisma.service"
import { variableSymbol } from "@/modules/applications/domain/variable-symbol"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

describe("application list API", () => {
  let prisma: PrismaService
  let cookie: string
  let eventId: string
  const get = (query = "", session = cookie, id = eventId): Promise<Response> =>
    fetch(api(`/organizer/events/${id}/applications${query}`), { headers: { Cookie: session } })
  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    cookie = await signIn("organizator@example.com", "password1")
    eventId = (
      await prisma.event.findUniqueOrThrow({ where: { publicToken: "demo-letni-kemp-2027" } })
    ).id
  })
  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("returns personal details, frozen prices and stable newest-first ordering", async () => {
    const response = await get()
    expect(response.status).toBe(200)
    const rows = await response.json()
    const source = await prisma.application.findMany({
      where: { eventId },
      orderBy: [{ submittedAt: "desc" }, { number: "desc" }],
    })
    expect(rows.map((row: { id: string }) => row.id)).toEqual(source.map((row) => row.id))
    expect(rows[0]).toMatchObject({
      firstName: source[0].firstName,
      lastName: source[0].lastName,
      birthDate: source[0].birthDate.toISOString().slice(0, 10),
      email: source[0].email,
      gender: source[0].gender,
    })
    expect(rows[0].terms.length).toBeGreaterThan(0)
    for (const row of rows) expect(typeof row.amountOwedCzk).toBe("number")
  })

  it("combines term, status, gender and payment without losing other terms", async () => {
    const source = await prisma.application.findFirstOrThrow({
      where: {
        eventId,
        AND: [
          { terms: { some: { status: "CONFIRMED" } } },
          { terms: { none: { payments: { some: {} } } } },
        ],
      },
      include: { terms: true },
    })
    const term = source.terms.find((term) => term.status === "CONFIRMED")!
    const rows = await (
      await get(`?termId=${term.termId}&status=CONFIRMED&gender=${source.gender}&payment=UNPAID`)
    ).json()
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      expect(row.gender).toBe(source.gender)
      expect(row.paymentStatus).toBe("UNPAID")
      expect(row.terms).toEqual(
        expect.arrayContaining([expect.objectContaining({ id: term.termId, status: "CONFIRMED" })]),
      )
    }
    expect(await (await get("?termId=missing")).json()).toEqual([])
  })

  it("numbers the waitlist of a term per gender in the order applications were received", async () => {
    // The full demo camp has waitlisted applicants of both genders.
    const fullCamp = await prisma.event.findUniqueOrThrow({
      where: { publicToken: "demo-letni-kemp-plny" },
    })
    const waiting = await prisma.applicationTerm.findFirstOrThrow({
      where: { status: "WAITLISTED", application: { eventId: fullCamp.id } },
    })
    const rows = (await (
      await get(`?termId=${waiting.termId}&status=WAITLISTED`, cookie, fullCamp.id)
    ).json()) as {
      id: string
      gender: string
      submittedAt: string
      terms: { id: string; status: string; waitlistPosition: number | null }[]
    }[]
    expect(rows.length).toBeGreaterThan(0)
    for (const gender of ["FEMALE", "MALE"]) {
      const group = rows.filter((row) => row.gender === gender)
      const positions = group.map(
        (row) => row.terms.find((term) => term.id === waiting.termId)!.waitlistPosition,
      )
      expect(positions).toEqual(group.map((_, index) => index + 1))
      const times = group.map((row) => Date.parse(row.submittedAt))
      expect(times).toEqual([...times].sort((a, b) => a - b))
    }
    // Filtering by gender never renumbers the queue.
    const women = await (
      await get(`?termId=${waiting.termId}&status=WAITLISTED&gender=FEMALE`, cookie, fullCamp.id)
    ).json()
    expect(women.map((row: { id: string }) => row.id)).toEqual(
      rows.filter((row) => row.gender === "FEMALE").map((row) => row.id),
    )
  })

  it("filters on applications with no amount due, which the full camp has as waitlisted ones", async () => {
    // Only waitlisted terms: nothing is due until a place is confirmed.
    const fullCamp = await prisma.event.findUniqueOrThrow({
      where: { publicToken: "demo-letni-kemp-plny" },
    })
    const rows = (await (await get("?payment=NOTHING_DUE", cookie, fullCamp.id)).json()) as {
      paymentStatus: string
    }[]
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((row) => row.paymentStatus === "NOTHING_DUE")).toBe(true)
  })

  it("keeps the debt of a term when another term of the application is overpaid (D-088)", async () => {
    const source = await prisma.application.findFirstOrThrow({
      where: { eventId, terms: { some: {} } },
      include: { terms: true },
    })
    // Two confirmed terms: 1 000 due paid with 1 500 (overpaid), 2 000 due paid with 500 (owes 1 500).
    const [first, second] = source.terms
    const otherTerm = await prisma.term.findFirstOrThrow({
      where: { eventId, id: { not: first.termId } },
    })
    const secondTermId = second?.termId ?? otherTerm.id
    const secondId =
      second?.id ??
      (
        await prisma.applicationTerm.create({
          data: {
            organizationId: source.organizationId,
            applicationId: source.id,
            termId: secondTermId,
            status: "CONFIRMED",
            priceCzk: 2000,
          },
        })
      ).id
    await prisma.applicationTerm.update({
      where: { id: first.id },
      data: { status: "CONFIRMED", priceCzk: 1000 },
    })
    await prisma.applicationTerm.update({
      where: { id: secondId },
      data: { status: "CONFIRMED", priceCzk: 2000 },
    })
    const organizer = await prisma.user.findUniqueOrThrow({
      where: { email: "organizator@example.com" },
    })
    await prisma.payment.deleteMany({
      where: { applicationTermId: { in: [first.id, secondId] } },
    })
    await prisma.payment.createMany({
      data: [
        { applicationTermId: first.id, amountCzk: 1500 },
        { applicationTermId: secondId, amountCzk: 500 },
      ].map((payment) => ({
        ...payment,
        organizationId: source.organizationId,
        receiptId: randomUUID(),
        recordedById: organizer.id,
      })),
    })
    const find = async (query: string) =>
      ((await (await get(query)).json()) as { id: string }[]).map((row) => row.id)

    const row = ((await (await get()).json()) as { id: string }[]).find(
      (entry) => entry.id === source.id,
    )
    expect(row).toMatchObject({
      amountOwedCzk: 1500,
      paymentStatus: "PARTIALLY_PAID",
    })
    expect(await find("?payment=DEBT")).toContain(source.id)
    expect(await find("?payment=PARTIALLY_PAID")).toContain(source.id)
    expect(await find("?payment=OVERPAID")).not.toContain(source.id)
    expect(await find("?payment=PAID")).not.toContain(source.id)

    // Once the other term is settled, the overpayment remains a status, not a negative debt.
    await prisma.payment.create({
      data: {
        applicationTermId: secondId,
        amountCzk: 1500,
        organizationId: source.organizationId,
        receiptId: randomUUID(),
        recordedById: organizer.id,
      },
    })
    const settled = ((await (await get()).json()) as { id: string }[]).find(
      (entry) => entry.id === source.id,
    )
    expect(settled).toMatchObject({
      amountOwedCzk: 0,
      amountOverpaidCzk: 500,
      paymentStatus: "OVERPAID",
    })
    expect(await find("?payment=OVERPAID")).toContain(source.id)
    expect(await find("?payment=DEBT")).not.toContain(source.id)
    expect(await find("?payment=PAID")).not.toContain(source.id)
  })

  it("flags and filters applications with a request for individual accommodation (US-38)", async () => {
    const [first, second] = await prisma.application.findMany({
      where: { eventId },
      orderBy: { number: "asc" },
      take: 2,
    })
    await prisma.application.updateMany({
      where: { id: { in: [first.id, second.id] } },
      data: { individualAccommodation: true },
    })
    const all = await (await get()).json()
    expect(
      all.filter((row: { individualAccommodation: boolean }) => row.individualAccommodation),
    ).toHaveLength(2)

    const rows = await (await get("?accommodation=INDIVIDUAL")).json()
    expect(rows.map((row: { id: string }) => row.id).sort()).toEqual([first.id, second.id].sort())
    expect(
      rows.every((row: { individualAccommodation: boolean }) => row.individualAccommodation),
    ).toBe(true)
    const combined = await (
      await get(`?accommodation=INDIVIDUAL&q=${encodeURIComponent(first.lastName)}`)
    ).json()
    expect(combined.map((row: { id: string }) => row.id)).toContain(first.id)
    await prisma.application.updateMany({
      where: { id: { in: [first.id, second.id] } },
      data: { individualAccommodation: false },
    })
  })

  it("validates filters and protects organization data", async () => {
    for (const query of [
      "?accommodation=OTHER",
      "?payment=OTHER",
      "?status=OTHER",
      "?gender=OTHER",
      `?q=${"a".repeat(101)}`,
    ])
      expect((await get(query)).status).toBe(400)
    expect((await get("", "")).status).toBe(401)
    expect((await get("", await signIn("ucastnik@example.com", "password4"))).status).toBe(403)
    const foreign = await prisma.event.findUniqueOrThrow({
      where: { publicToken: "demo-horsky-vikend-2027" },
    })
    const response = await get("", cookie, foreign.id)
    expect(response.status).toBe(403)
    expect(await response.text()).not.toContain(foreign.name)
    expect((await get("", cookie, "missing")).status).toBe(403)
  })

  it("searches names, e-mails and variable symbols only within the authorized event", async () => {
    const source = await prisma.application.findFirstOrThrow({ where: { eventId } })
    for (const q of [
      `${source.lastName} ${source.firstName}`,
      source.email.toUpperCase(),
      variableSymbol(source.number),
    ]) {
      const response = await get(`?q=${encodeURIComponent(q)}`)
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual(
        expect.arrayContaining([expect.objectContaining({ id: source.id })]),
      )
    }
    expect(await (await get("?q=no-such-participant-xyz")).json()).toEqual([])
    const foreign = await prisma.event.findUniqueOrThrow({
      where: { publicToken: "demo-horsky-vikend-2027" },
    })
    expect((await get(`?q=${encodeURIComponent(source.email)}`, cookie, foreign.id)).status).toBe(
      403,
    )
  })

  it("lists the applications to evaluate from the oldest (US-103)", async () => {
    const manual = await prisma.event.findUniqueOrThrow({
      where: { publicToken: "demo-rucni-vyhodnoceni-2028" },
      include: { terms: true },
    })
    const [term] = manual.terms
    const submit = (firstName: string, submittedAt: string) =>
      prisma.application.create({
        data: {
          organizationId: manual.organizationId,
          eventId: manual.id,
          accessToken: `us-103-${firstName}`,
          firstName,
          lastName: "Fronta",
          birthDate: new Date("2012-05-12"),
          gender: "FEMALE",
          email: `${firstName}@example.com`,
          consentAt: new Date(submittedAt),
          locale: "cs",
          submittedAt: new Date(submittedAt),
          terms: {
            create: [
              {
                organizationId: manual.organizationId,
                termId: term.id,
                status: "TO_EVALUATE",
                priceCzk: 1800,
              },
            ],
          },
        },
      })
    await submit("Druha", "2027-03-10T09:13:00Z")
    await submit("Prvni", "2027-03-10T09:12:00Z")

    const rows = await (await get("?status=TO_EVALUATE", cookie, manual.id)).json()
    expect(rows.map((row: { firstName: string }) => row.firstName)).toEqual(["Prvni", "Druha"])
    const filtered = await (
      await get(`?status=TO_EVALUATE&termId=${term.id}&q=druha`, cookie, manual.id)
    ).json()
    expect(filtered.map((row: { firstName: string }) => row.firstName)).toEqual(["Druha"])
    expect(await (await get("?status=TO_EVALUATE")).json()).toEqual([])
  })
})
