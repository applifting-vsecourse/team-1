// Fee for the participants of an event (D-321, D-322, D-323): the organizer sees the fee of their
// own events, the admin sees every organization's for a period.
import { randomUUID } from "node:crypto"
import { PrismaService } from "@/core/prisma/prisma.service"
import {
  api,
  connectTestPrisma,
  nextTermNumber,
  resetAndSeed,
  signIn,
} from "@/test/integration/test-api"

type Status = "CONFIRMED" | "WAITLISTED" | "TO_EVALUATE" | "CANCELLED" | "ARCHIVED"
type Fee = {
  participants: number
  pricePerParticipantCzk: number
  feeCzk: number
  isFree: boolean
  modules: { module: string; priceCzk: number }[]
}
type OrganizerFee = Fee & { billing: { status: string } }
type AdminFees = {
  organizationCount: number
  eventCount: number
  freeEventCount: number
  participants: number
  feeCzk: number
  organizations: {
    name: string
    participants: number
    feeCzk: number
    events: (Fee & { name: string; firstTermStartsOn: string })[]
  }[]
}

describe("event fee (integration)", () => {
  let prisma: PrismaService
  let organizer: string
  let otherOrganizer: string
  let admin: string
  let organizationId: string
  let sequence = 0

  const get = (path: string, cookie?: string): Promise<Response> =>
    fetch(api(path), { headers: cookie ? { Cookie: cookie } : {} })
  const organizerFee = async (eventId: string): Promise<OrganizerFee> =>
    (await (await get(`/organizer/events/${eventId}/fee`, organizer)).json()) as OrganizerFee
  const previewFee = (eventId: string, cookie: string = organizer) =>
    fetch(api(`/organizer/events/${eventId}/fee/preview`), {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ payments: true, documentsLogistics: true, economics: true }),
    })
  const adminFees = async (from: string, to: string): Promise<AdminFees> =>
    (await (await get(`/admin/fees?from=${from}&to=${to}`, admin)).json()) as AdminFees

  const newEvent = (
    orgId: string,
    createdAt: Date,
    modules: Partial<Record<string, boolean>> = {},
  ) =>
    prisma.event.create({
      data: {
        organizationId: orgId,
        name: `Fee ${++sequence}`,
        publicToken: `fee-${randomUUID()}`,
        createdAt,
        ...modules,
      },
    })
  const newTerm = async (orgId: string, eventId: string, startsOn: string) =>
    prisma.term.create({
      data: {
        organizationId: orgId,
        eventId,
        number: await nextTermNumber(prisma, eventId),
        startsOn: new Date(startsOn),
        endsOn: new Date(startsOn),
        priceCzk: 1000,
      },
    })
  /** One participant with a status in each given term and the history that led there. */
  const apply = async (
    orgId: string,
    eventId: string,
    terms: {
      termId: string
      status: Status
      history?: [Status, Date][]
      /** Where the history starts: automatic evaluation confirms an application on arrival. */
      startedAs?: Status
    }[],
    person: { firstName: string; lastName: string } = {
      firstName: "Dítě",
      lastName: `Poplatek ${++sequence}`,
    },
  ) => {
    const application = await prisma.application.create({
      data: {
        organizationId: orgId,
        eventId,
        accessToken: `fee-${randomUUID()}`,
        ...person,
        birthDate: new Date("2012-01-01"),
        gender: "FEMALE",
        email: `fee-${randomUUID()}@example.com`,
        consentAt: new Date(),
      },
    })
    for (const { termId, status, history = [], startedAs = "TO_EVALUATE" } of terms) {
      const applicationTerm = await prisma.applicationTerm.create({
        data: {
          organizationId: orgId,
          applicationId: application.id,
          termId,
          status,
          priceCzk: 1000,
        },
      })
      let from: Status = startedAs
      for (const [toStatus, createdAt] of history) {
        await prisma.applicationTermStatusChange.create({
          data: {
            organizationId: orgId,
            applicationTermId: applicationTerm.id,
            fromStatus: from,
            toStatus,
            createdAt,
          },
        })
        from = toStatus
      }
    }
  }

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    organizer = await signIn("organizator@example.com", "password1")
    otherOrganizer = await signIn("organizator2@example.com", "password2")
    admin = await signIn(
      process.env.SUPERADMIN_EMAIL ?? "admin@example.com",
      process.env.SUPERADMIN_PASSWORD ?? "adminpassword",
    )
    const member = await prisma.user.findUniqueOrThrow({
      where: { email: "organizator@example.com" },
      include: { memberships: true },
    })
    organizationId = member.memberships[0].organizationId
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("counts confirmed participants once and charges the price of the enabled modules", async () => {
    // An older event of the organization makes this one a paid event, not the free first one.
    await newEvent(organizationId, new Date("1999-01-01"))
    const event = await newEvent(organizationId, new Date("1999-06-01"), {
      paymentsEnabled: true,
      documentsLogisticsEnabled: false,
      economicsEnabled: false,
    })
    const first = await newTerm(organizationId, event.id, "2099-07-10")
    const second = await newTerm(organizationId, event.id, "2099-08-10")
    const day = (iso: string) => new Date(`${iso}T10:00:00Z`)

    await apply(organizationId, event.id, [
      { termId: first.id, status: "CONFIRMED" },
      { termId: second.id, status: "CONFIRMED" },
    ])
    await apply(organizationId, event.id, [{ termId: first.id, status: "CONFIRMED" }])
    await apply(organizationId, event.id, [{ termId: first.id, status: "WAITLISTED" }])
    await apply(organizationId, event.id, [{ termId: first.id, status: "TO_EVALUATE" }])
    await apply(organizationId, event.id, [
      { termId: first.id, status: "CANCELLED", history: [["CANCELLED", day("2099-05-01")]] },
    ])
    // Confirmed, then cancelled before the term started: not charged.
    await apply(organizationId, event.id, [
      {
        termId: first.id,
        status: "CANCELLED",
        history: [
          ["CONFIRMED", day("2099-04-01")],
          ["CANCELLED", day("2099-07-09")],
        ],
      },
    ])
    // Cancelled after the term started: still charged.
    await apply(organizationId, event.id, [
      {
        termId: first.id,
        status: "CANCELLED",
        history: [
          ["CONFIRMED", day("2099-04-01")],
          ["CANCELLED", day("2099-07-11")],
        ],
      },
    ])

    const { billing, ...fee } = await organizerFee(event.id)
    expect(billing.status).toBe("UNBILLED")
    expect(fee).toMatchObject({
      participants: 3,
      pricePerParticipantCzk: 45,
      feeCzk: 135,
      isFree: false,
    })
    expect(fee.modules.map((line) => line.module)).toEqual(["base", "payments"])

    const preview = await previewFee(event.id)
    expect(preview.status).toBe(200)
    expect(await preview.json()).toMatchObject({
      current: fee,
      proposed: {
        participants: 3,
        pricePerParticipantCzk: 80,
        feeCzk: 240,
        modules: [
          { module: "base", priceCzk: 30 },
          { module: "payments", priceCzk: 15 },
          { module: "documentsLogistics", priceCzk: 15 },
          { module: "economics", priceCzk: 20 },
        ],
      },
    })
    expect(await organizerFee(event.id)).toEqual({ ...fee, billing })
    expect((await previewFee(event.id, otherOrganizer)).status).toBe(403)
  })

  it("charges an older organization's first event consistently across organizer and admin views", async () => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { email: "organizator@example.com" },
    })
    const organization = await prisma.organization.create({
      data: {
        name: "Před spuštěním",
        bankAccount: "2900123456/2010",
        createdAt: new Date("2020-01-01"),
        members: { create: { userId: user.id } },
      },
    })
    const event = await newEvent(organization.id, new Date())
    const term = await newTerm(organization.id, event.id, "2078-07-10")
    await apply(organization.id, event.id, [{ termId: term.id, status: "CONFIRMED" }])

    const detail = await get(`/organizer/events/${event.id}`, organizer)
    expect(await detail.json()).toMatchObject({ isFree: false })
    expect(await organizerFee(event.id)).toMatchObject({ isFree: false, feeCzk: 80 })
    expect(await (await previewFee(event.id)).json()).toMatchObject({
      current: { isFree: false, feeCzk: 80 },
      proposed: { isFree: false, feeCzk: 80 },
    })
    const fees = await adminFees("2078-01-01", "2078-12-31")
    expect(fees.organizations.find((group) => group.name === organization.name)).toMatchObject({
      feeCzk: 80,
      events: [{ isFree: false, feeCzk: 80 }],
    })
  })

  it("makes the first event of the organization free but keeps the price", async () => {
    const event = await newEvent(organizationId, new Date("1990-01-01"), {
      economicsEnabled: false,
    })
    const term = await newTerm(organizationId, event.id, "2099-07-10")
    await apply(organizationId, event.id, [{ termId: term.id, status: "CONFIRMED" }])

    expect(await organizerFee(event.id)).toMatchObject({
      participants: 1,
      pricePerParticipantCzk: 60,
      feeCzk: 0,
      isFree: true,
    })
    const preview = await previewFee(event.id)
    expect(preview.status).toBe(200)
    expect(await preview.json()).toMatchObject({
      proposed: { participants: 1, pricePerParticipantCzk: 80, feeCzk: 0, isFree: true },
    })
  })

  it("follows who was on the event when an application is cancelled", async () => {
    await newEvent(organizationId, new Date("1998-01-01"))
    const event = await newEvent(organizationId, new Date("1998-06-01"))
    const term = await newTerm(organizationId, event.id, "2099-07-10")
    const day = (iso: string) => new Date(`${iso}T10:00:00Z`)

    // Confirmed on arrival (no change into CONFIRMED), cancelled after the start: charged.
    await apply(organizationId, event.id, [
      {
        termId: term.id,
        status: "CANCELLED",
        startedAs: "CONFIRMED",
        history: [["CANCELLED", day("2099-07-11")]],
      },
    ])
    // Confirmed, moved to the substitutes, cancelled at the start: never on the event.
    await apply(organizationId, event.id, [
      {
        termId: term.id,
        status: "CANCELLED",
        history: [
          ["CONFIRMED", day("2099-04-01")],
          ["WAITLISTED", day("2099-05-01")],
          ["CANCELLED", day("2099-07-10")],
        ],
      },
    ])

    expect((await organizerFee(event.id)).participants).toBe(1)
  })

  it("counts a person who applied to two terms separately once", async () => {
    await newEvent(organizationId, new Date("1997-01-01"))
    const event = await newEvent(organizationId, new Date("1997-06-01"))
    const first = await newTerm(organizationId, event.id, "2099-07-10")
    const second = await newTerm(organizationId, event.id, "2099-08-10")
    const person = { firstName: "Eva", lastName: "Dvojitá" }
    await apply(organizationId, event.id, [{ termId: first.id, status: "CONFIRMED" }], person)
    await apply(organizationId, event.id, [{ termId: second.id, status: "CONFIRMED" }], {
      firstName: "EVA",
      lastName: "dvojita",
    })

    expect((await organizerFee(event.id)).participants).toBe(1)
  })

  it("does not show the fee of another organization's event", async () => {
    const event = await newEvent(organizationId, new Date())
    const response = await get(`/organizer/events/${event.id}/fee`, otherOrganizer)
    expect(response.status).toBe(403)
  })

  it("lists fees by organization for events whose first term starts in the period", async () => {
    const organization = await prisma.organization.create({
      data: { name: "Aaa poplatky", bankAccount: "2900123456/2010" },
    })
    const free = await newEvent(organization.id, new Date("2020-01-01"))
    const paid = await newEvent(organization.id, new Date("2021-01-01"), {
      documentsLogisticsEnabled: false,
      economicsEnabled: false,
    })
    const outside = await newEvent(organization.id, new Date("2022-01-01"))
    for (const [event, startsOn, count] of [
      [free, "2088-02-02", 2],
      [paid, "2088-07-12", 3],
      [outside, "2089-03-01", 4],
    ] as const) {
      const term = await newTerm(organization.id, event.id, startsOn)
      for (let i = 0; i < count; i++) {
        await apply(organization.id, event.id, [{ termId: term.id, status: "CONFIRMED" }])
      }
    }

    const fees = await adminFees("2088-01-01", "2088-12-31")
    const group = fees.organizations.find((item) => item.name === "Aaa poplatky")
    expect(group).toMatchObject({ participants: 5, feeCzk: 3 * 45 })
    expect(group?.events.map((event) => event.firstTermStartsOn)).toEqual([
      "2088-02-02",
      "2088-07-12",
    ])
    expect(group?.events[0]).toMatchObject({ isFree: true, feeCzk: 0, pricePerParticipantCzk: 80 })
    expect(fees.freeEventCount).toBeGreaterThanOrEqual(1)
    expect(fees.participants).toBe(
      fees.organizations.reduce((sum, item) => sum + item.participants, 0),
    )

    const empty = await adminFees("2087-01-01", "2087-12-31")
    expect(empty).toMatchObject({ organizationCount: 0, eventCount: 0, feeCzk: 0 })
  })

  it("keeps an event whose only term was cancelled while its fee is still due", async () => {
    const organization = await prisma.organization.create({
      data: { name: "Bbb zrušený termín", bankAccount: "2900123456/2010" },
    })
    await newEvent(organization.id, new Date("2019-01-01"))
    const event = await newEvent(organization.id, new Date("2019-06-01"))
    const term = await newTerm(organization.id, event.id, "2086-07-10")
    await prisma.term.update({ where: { id: term.id }, data: { cancelledAt: new Date() } })
    await apply(organization.id, event.id, [{ termId: term.id, status: "ARCHIVED" }])
    // Cancelled before it started: no fee, so the event with only this term stays out.
    const empty = await newEvent(organization.id, new Date("2019-07-01"))
    const emptyTerm = await newTerm(organization.id, empty.id, "2086-07-11")
    await prisma.term.update({ where: { id: emptyTerm.id }, data: { cancelledAt: new Date() } })

    const group = (await adminFees("2086-01-01", "2086-12-31")).organizations.find(
      (item) => item.name === "Bbb zrušený termín",
    )
    expect(group?.events).toHaveLength(1)
    expect(group?.events[0]).toMatchObject({ participants: 1, feeCzk: 80 })
  })

  it("keeps the period of a cancelled term whose fee is still due when a later term remains", async () => {
    const organization = await prisma.organization.create({
      data: { name: "Ccc dva termíny", bankAccount: "2900123456/2010" },
    })
    await newEvent(organization.id, new Date("2018-01-01"))
    const event = await newEvent(organization.id, new Date("2018-06-01"))
    const december = await newTerm(organization.id, event.id, "2085-12-10")
    const january = await newTerm(organization.id, event.id, "2086-01-10")
    await prisma.term.update({ where: { id: december.id }, data: { cancelledAt: new Date() } })
    await apply(organization.id, event.id, [{ termId: december.id, status: "ARCHIVED" }])
    await apply(organization.id, event.id, [{ termId: january.id, status: "CONFIRMED" }])

    const inDecember = (await adminFees("2085-12-01", "2085-12-31")).organizations.find(
      (item) => item.name === "Ccc dva termíny",
    )
    expect(inDecember?.events[0]).toMatchObject({
      participants: 2,
      firstTermStartsOn: "2085-12-10",
    })
    const inJanuary = (await adminFees("2086-01-01", "2086-01-31")).organizations.find(
      (item) => item.name === "Ccc dva termíny",
    )
    expect(inJanuary).toBeUndefined()
  })

  it("shows aggregates for active and empty organizations without exposing personal data", async () => {
    const empty = await prisma.organization.create({
      data: { name: "Aaa prázdná organizace", bankAccount: "2900123456/2010" },
    })
    const organization = await prisma.organization.create({
      data: { name: "Zzz zkouška přehledu", bankAccount: "2900123456/2010" },
    })
    const event = await newEvent(organization.id, new Date("2020-01-01"))
    const paid = await newEvent(organization.id, new Date("2021-01-01"))
    const draft = await newEvent(organization.id, new Date("2022-01-01"))
    const freeTerm = await newTerm(organization.id, event.id, "2084-07-12")
    const first = await newTerm(organization.id, paid.id, "2084-08-13")
    const second = await newTerm(organization.id, paid.id, "2084-08-14")
    const person = { firstName: "Private given name", lastName: "Private family name" }
    await apply(organization.id, event.id, [{ termId: freeTerm.id, status: "CONFIRMED" }], person)
    await apply(organization.id, paid.id, [{ termId: first.id, status: "CONFIRMED" }], person)
    await apply(organization.id, paid.id, [{ termId: second.id, status: "CONFIRMED" }], person)
    await apply(organization.id, paid.id, [{ termId: first.id, status: "WAITLISTED" }])

    const listResponse = await get("/admin/organizations", admin)
    expect(listResponse.status).toBe(200)
    const list = (await listResponse.json()) as { organizationId: string; name: string }[]
    const names = list.map((item) => item.name)
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "cs")))
    const emptyRow = list.find((item) => item.organizationId === empty.id)
    const organizationRow = list.find((item) => item.organizationId === organization.id)
    expect(emptyRow).toEqual({
      organizationId: empty.id,
      name: empty.name,
      createdAt: empty.createdAt.toISOString(),
      organizerCount: 0,
      eventCount: 0,
      participants: 0,
      feeCzk: 0,
      billingDetails: {
        name: null,
        ico: null,
        dic: null,
        street: null,
        postalCode: null,
        city: null,
      },
      missingBilling: ["name", "street", "postalCode", "city"],
    })
    expect(organizationRow).toMatchObject({
      organizationId: organization.id,
      name: organization.name,
      eventCount: 3,
      participants: 2,
      feeCzk: 80,
    })
    expect(list.find((item) => item.organizationId === organizationId)).toMatchObject({
      organizerCount: 2,
    })

    const path = `/admin/organizations/${organization.id}`
    const detailResponse = await get(path, admin)
    expect(detailResponse.status).toBe(200)
    const fees = await adminFees("2084-01-01", "2084-12-31")
    const group = fees.organizations.find(({ name }) => name === organization.name)
    expect(group?.events).toHaveLength(2)
    // Nothing is billed, and a free event has no settlement at all.
    const unbilled = { status: "UNBILLED", date: null, invoiceNumber: null, totalCzk: null }
    expect(await detailResponse.json()).toEqual({
      ...organizationRow,
      events: [
        ...group!.events.map((event) => ({
          ...event,
          billing: event.isFree ? null : { ...unbilled, canBill: false },
        })),
        {
          eventId: draft.id,
          name: draft.name,
          firstTermStartsOn: null,
          participants: 0,
          feeCzk: 0,
          pricePerParticipantCzk: 80,
          isFree: false,
          modules: group!.events[0].modules,
          billing: { ...unbilled, canBill: false },
        },
      ],
    })
    expect(await (await get(`/admin/organizations/${empty.id}`, admin)).json()).toEqual({
      ...emptyRow,
      events: [],
    })
    expect((await get("/admin/organizations/missing", admin)).status).toBe(404)
    for (const endpoint of ["/admin/organizations", path]) {
      expect((await get(endpoint, organizer)).status).toBe(403)
      expect((await get(endpoint)).status).toBe(401)
      expect(
        (await fetch(api(endpoint), { method: "PATCH", headers: { Cookie: admin } })).status,
      ).toBe(404)
    }
  })

  it("rejects a malformed or reversed period", async () => {
    expect((await get("/admin/fees?from=2088-02-31&to=2088-12-31", admin)).status).toBe(400)
    expect((await get("/admin/fees?from=2088-12-31&to=2088-01-01", admin)).status).toBe(400)
    expect((await get("/admin/fees?from=x&to=2088-01-01", admin)).status).toBe(400)
    expect((await get("/admin/fees", admin)).status).toBe(400)
  })

  it("is closed to organizers and to anyone without a session", async () => {
    const path = "/admin/fees?from=2088-01-01&to=2088-12-31"
    expect((await get(path, organizer)).status).toBe(403)
    expect((await get(path)).status).toBe(401)
    const event = await newEvent(organizationId, new Date())
    expect((await get(`/organizer/events/${event.id}/fee`)).status).toBe(401)
    expect((await get(`/organizer/events/${event.id}/fee`, admin)).status).toBe(403)
  })
})
