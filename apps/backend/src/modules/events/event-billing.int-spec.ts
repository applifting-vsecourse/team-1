// Settlement of the platform fee (D-368, D-373, D-374): billing details of the organization, the
// admin moving an ended event Unbilled → Billed → Paid, the invoice number and the PDF.
import { randomUUID } from "node:crypto"
import { PrismaService } from "@/core/prisma/prisma.service"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import {
  api,
  connectTestPrisma,
  nextTermNumber,
  resetAndSeed,
  signIn,
} from "@/test/integration/test-api"

type Billing = {
  status: "UNBILLED" | "BILLED" | "PAID"
  invoiceNumber: string | null
  dueOn: string | null
  amounts: { baseCzk: number; vatCzk: number; totalCzk: number } | null
  invoiceAvailable: boolean
  missingDetails: string[]
  paymentSpayd: string | null
}
type Fee = { participants: number; feeCzk: number; billing: Billing }

describe("event billing (integration)", () => {
  let prisma: PrismaService
  let organizer: string
  let otherOrganizer: string
  let admin: string
  let organizationId: string
  let otherOrganizationId: string
  let sequence = 0

  const send = (path: string, cookie: string, method = "GET", body?: unknown): Promise<Response> =>
    fetch(api(path), {
      method,
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  const bill = (eventId: string, cookie = admin, expectedFeeCzk = 225) =>
    send(`/admin/events/${eventId}/billing/billed`, cookie, "POST", { expectedFeeCzk })
  const pay = (eventId: string, cookie = admin) =>
    send(`/admin/events/${eventId}/billing/paid`, cookie, "POST")
  const code = async (response: Response): Promise<string> =>
    ((await response.json()) as { code: string }).code
  const fee = async (eventId: string): Promise<Fee> =>
    (await (await send(`/organizer/events/${eventId}/fee`, organizer)).json()) as Fee
  const detailsPath = (orgId: string) => `/organizer/organizations/${orgId}/billing-details`

  /** A paid event (not the organization's first) with `participants` confirmed and a term at `endsOn`. */
  const newEvent = async (orgId: string, endsOn: string, participants = 5) => {
    const event = await prisma.event.create({
      data: {
        organizationId: orgId,
        name: `Billing ${++sequence}`,
        publicToken: `billing-${randomUUID()}`,
        createdAt: new Date("1999-06-01"),
        paymentsEnabled: true,
        documentsLogisticsEnabled: false,
        economicsEnabled: false,
      },
    })
    const term = await prisma.term.create({
      data: {
        organizationId: orgId,
        eventId: event.id,
        number: await nextTermNumber(prisma, event.id),
        startsOn: new Date(endsOn),
        endsOn: new Date(endsOn),
        priceCzk: 1000,
      },
    })
    for (let i = 0; i < participants; i++) await addParticipant(orgId, event.id, term.id)
    return { event, term }
  }
  const addParticipant = async (orgId: string, eventId: string, termId: string) => {
    const application = await prisma.application.create({
      data: {
        organizationId: orgId,
        eventId,
        accessToken: `billing-${randomUUID()}`,
        firstName: "Dítě",
        lastName: `Poplatek ${++sequence}`,
        birthDate: new Date("2012-01-01"),
        gender: "FEMALE",
        email: `billing-${randomUUID()}@example.com`,
        consentAt: new Date(),
      },
    })
    await prisma.applicationTerm.create({
      data: {
        organizationId: orgId,
        applicationId: application.id,
        termId,
        status: "CONFIRMED",
        priceCzk: 1000,
      },
    })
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
    const member = async (email: string) =>
      (
        await prisma.user.findUniqueOrThrow({
          where: { email },
          include: { memberships: true },
        })
      ).memberships[0].organizationId
    organizationId = await member("organizator@example.com")
    otherOrganizationId = await member("organizator2@example.com")
    // An older event makes every event created below a paid one.
    await prisma.event.create({
      data: {
        organizationId,
        name: "First",
        publicToken: `billing-${randomUUID()}`,
        createdAt: new Date("1998-01-01"),
      },
    })
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  describe("billing details of the organization", () => {
    it("starts empty and says what the invoice lacks", async () => {
      const response = await send(detailsPath(organizationId), organizer)
      expect(response.status).toBe(200)
      expect(await response.json()).toMatchObject({
        name: null,
        ico: null,
        missing: ["name", "street", "postalCode", "city"],
      })
    })

    it("checks only the formats, under the field's own code", async () => {
      const save = (body: object) => send(detailsPath(organizationId), organizer, "PUT", body)
      const bad = await save({ ico: "1234" })
      expect(bad.status).toBe(400)
      expect(await code(bad)).toBe("BILLING_ICO_INVALID")
      expect(await code(await save({ dic: "123" }))).toBe("BILLING_DIC_INVALID")
      expect(await code(await save({ postalCode: "12" }))).toBe("BILLING_POSTAL_CODE_INVALID")
    })

    it("refuses incomplete details and keeps what was there", async () => {
      for (const body of [{}, { name: "Spolek, z. s.", ico: "08765432", street: " " }]) {
        const response = await send(detailsPath(organizationId), organizer, "PUT", body)
        expect(response.status).toBe(400)
        expect(await code(response)).toBe("BILLING_DETAILS_INCOMPLETE")
      }
      expect(await (await send(detailsPath(organizationId), organizer)).json()).toMatchObject({
        name: null,
        ico: null,
      })
    })

    it("saves without ICO and DIC", async () => {
      const saved = await send(detailsPath(otherOrganizationId), otherOrganizer, "PUT", {
        name: "Spolek, z. s.",
        street: "Horská 1",
        postalCode: "46001",
        city: "Liberec",
      })
      expect(saved.status).toBe(200)
      expect(await saved.json()).toMatchObject({ ico: null, dic: null, missing: [] })
    })

    it("refuses another organization's organizer and an admin", async () => {
      expect((await send(detailsPath(organizationId), otherOrganizer)).status).toBe(403)
      expect(
        (await send(detailsPath(organizationId), otherOrganizer, "PUT", { name: "x" })).status,
      ).toBe(403)
      expect((await send(detailsPath(organizationId), admin)).status).toBe(403)
    })
  })

  describe("marking as billed", () => {
    it("refuses an event that has not ended and a free one", async () => {
      const { event } = await newEvent(organizationId, "2099-07-10")
      const early = await bill(event.id)
      expect(early.status).toBe(409)
      expect(await code(early)).toBe("EVENT_NOT_ENDED")

      const free = await prisma.event.create({
        data: {
          organizationId: otherOrganizationId,
          name: "Free",
          publicToken: `billing-${randomUUID()}`,
          createdAt: new Date("2999-01-01"),
        },
      })
      await prisma.term.create({
        data: {
          organizationId: otherOrganizationId,
          eventId: free.id,
          number: 1,
          startsOn: new Date("2020-01-01"),
          endsOn: new Date("2020-01-02"),
          priceCzk: 1000,
        },
      })
      // The oldest event of an organization created since the offer began is the free one.
      await prisma.organization.update({
        where: { id: otherOrganizationId },
        data: { createdAt: new Date("2999-01-01") },
      })
      await prisma.event.deleteMany({
        where: { organizationId: otherOrganizationId, id: { not: free.id } },
      })
      expect(await code(await bill(free.id))).toBe("FREE_EVENT_NOT_BILLABLE")
    })

    it("stores the amounts with 21 % VAT, numbers the invoice and sets the due day", async () => {
      const { event } = await newEvent(organizationId, "2020-07-10", 5)
      const response = await bill(event.id)
      expect(response.status).toBe(200)
      const billing = (await response.json()) as Billing
      // 5 participants × 45 Kč (base and payments); VAT 47.25 → 47.
      expect(billing).toMatchObject({
        status: "BILLED",
        amounts: { baseCzk: 225, vatCzk: 47, totalCzk: 272 },
        invoiceAvailable: false,
        missingDetails: ["name", "street", "postalCode", "city"],
      })
      expect(billing.invoiceNumber).toMatch(/^20\d{2}\d{6}$/)

      const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } })
      const due = stored.dueOn!.getTime() - todayInPrague(stored.billedAt!).getTime()
      expect(due).toBe(30 * 86_400_000)
    })

    it("requires a fresh confirmation if the fee changes", async () => {
      const { event, term } = await newEvent(organizationId, "2020-07-09")
      const original = await fee(event.id)
      await addParticipant(organizationId, event.id, term.id)
      const stale = await bill(event.id, admin, original.feeCzk)
      expect(stale.status).toBe(409)
      expect(await code(stale)).toBe("BILLING_FEE_CHANGED")
      const current = await fee(event.id)
      expect(current.billing.invoiceNumber).toBeNull()
      expect((await bill(event.id, admin, current.feeCzk)).status).toBe(200)
    })

    it("keeps the stored fee when participants change afterwards", async () => {
      const { event, term } = await newEvent(organizationId, "2020-07-11", 2)
      await bill(event.id, admin, 90)
      const before = await fee(event.id)
      expect(before).toMatchObject({ participants: 2, feeCzk: 90 })

      await addParticipant(organizationId, event.id, term.id)
      const after = await fee(event.id)
      expect(after).toMatchObject({ participants: 2, feeCzk: 90 })
      expect(after.billing.amounts).toEqual(before.billing.amounts)

      const response = await send("/admin/fees?from=2020-07-11&to=2020-07-11", admin)
      expect(response.status).toBe(200)
      const { organizations } = (await response.json()) as {
        organizations: {
          organizationId: string
          events: { eventId: string; participants: number; feeCzk: number }[]
          participants: number
          feeCzk: number
        }[]
      }
      const group = organizations.find((item) => item.organizationId === organizationId)
      expect(group?.events.find((item) => item.eventId === event.id)).toMatchObject({
        participants: 2,
        feeCzk: 90,
      })
      expect(group).toMatchObject({ participants: 2, feeCzk: 90 })
    })

    it("gives the QR payment of the total with the invoice number as variable symbol", async () => {
      const { event } = await newEvent(organizationId, "2020-07-12", 2)
      await bill(event.id, admin, 90)
      const { billing } = await fee(event.id)
      expect(billing.paymentSpayd).toContain(`AM:${billing.amounts!.totalCzk}.00`)
      expect(billing.paymentSpayd).toContain(`X-VS:${billing.invoiceNumber}`)
    })

    it("lets only one of two admins through and leaves no gap in the numbers", async () => {
      const first = await newEvent(organizationId, "2020-08-01")
      const second = await newEvent(organizationId, "2020-08-02")
      const results = await Promise.all([
        bill(first.event.id),
        bill(first.event.id),
        bill(second.event.id),
      ])
      expect(results.map((r) => r.status).sort()).toEqual([200, 200, 409])
      const numbers = (
        await prisma.event.findMany({
          where: { id: { in: [first.event.id, second.event.id] } },
          select: { invoiceNumber: true },
        })
      )
        .map((e) => Number(e.invoiceNumber))
        .sort()
      expect(numbers[1] - numbers[0]).toBe(1)
    })

    it("locks the modules once billed", async () => {
      const { event } = await newEvent(organizationId, "2020-08-03")
      await bill(event.id)
      const change = await send(`/organizer/events/${event.id}/modules`, organizer, "PUT", {
        payments: true,
        documentsLogistics: true,
        economics: false,
      })
      expect(change.status).toBe(409)
      expect(await code(change)).toBe("BILLED_EVENT_MODULE_LOCKED")
      const unchanged = await send(`/organizer/events/${event.id}/modules`, organizer, "PUT", {
        payments: true,
        documentsLogistics: false,
        economics: false,
      })
      expect(unchanged.status).toBe(200)
    })

    it("refuses an organizer on the admin API", async () => {
      const { event } = await newEvent(organizationId, "2020-08-04")
      expect((await bill(event.id, organizer)).status).toBe(403)
      expect((await pay(event.id, organizer)).status).toBe(403)
    })
  })

  describe("marking as paid", () => {
    it("moves only forward, one step at a time", async () => {
      const { event } = await newEvent(organizationId, "2020-09-01")
      expect(await code(await pay(event.id))).toBe("BILLING_STATUS_INVALID")
      await bill(event.id)
      expect(await code(await bill(event.id))).toBe("BILLING_STATUS_INVALID")
      const paid = await pay(event.id)
      expect(paid.status).toBe(200)
      expect(((await paid.json()) as Billing).status).toBe("PAID")
      expect(await code(await pay(event.id))).toBe("BILLING_STATUS_INVALID")
      expect(await code(await bill(event.id))).toBe("BILLING_STATUS_INVALID")
      expect((await fee(event.id)).billing.paymentSpayd).toBeNull()
    })
  })

  describe("organization list and detail for the admin", () => {
    it("shows the details read-only, what is missing and the settlement of each event", async () => {
      const { event } = await newEvent(organizationId, "2020-09-10")
      // Partial details can no longer be saved, but organizations may have them from before.
      await prisma.organization.update({
        where: { id: organizationId },
        data: { billingName: "Spolek, z. s." },
      })
      const list = (await (await send("/admin/organizations", admin)).json()) as {
        organizationId: string
        missingBilling: string[]
      }[]
      expect(list.find((o) => o.organizationId === organizationId)?.missingBilling).toEqual([
        "street",
        "postalCode",
        "city",
      ])
      const detail = (await (
        await send(`/admin/organizations/${organizationId}`, admin)
      ).json()) as {
        events: { eventId: string; billing: { status: string; canBill: boolean } | null }[]
      }
      expect(detail.events.find((e) => e.eventId === event.id)?.billing).toMatchObject({
        status: "UNBILLED",
        canBill: true,
      })
      expect((await send("/admin/organizations", organizer)).status).toBe(403)
    })
  })

  describe("invoice PDF", () => {
    it("is not available before billing or without the name and the whole address", async () => {
      const { event } = await newEvent(organizationId, "2020-10-01")
      const invoice = () => send(`/organizer/events/${event.id}/fee/invoice`, organizer)
      expect(await code(await invoice())).toBe("EVENT_NOT_BILLED")
      await bill(event.id)
      const missing = await invoice()
      expect(missing.status).toBe(409)
      expect(await code(missing)).toBe("INVOICE_DETAILS_MISSING")
    })

    it("is handed out once the details are complete and keeps the first complete ones", async () => {
      const { event } = await newEvent(organizationId, "2020-10-02")
      await bill(event.id)
      await send(detailsPath(organizationId), organizer, "PUT", {
        name: "Spolek, z. s.",
        ico: "08765432",
        street: "Horská 1203/12",
        postalCode: "46001",
        city: "Liberec",
      })
      const response = await send(`/organizer/events/${event.id}/fee/invoice`, organizer)
      expect(response.status).toBe(200)
      expect(response.headers.get("content-type")).toContain("application/pdf")
      expect(
        Buffer.from(await response.arrayBuffer())
          .subarray(0, 5)
          .toString(),
      ).toBe("%PDF-")

      await send(detailsPath(organizationId), organizer, "PUT", {
        name: "Přejmenovaný spolek",
        street: "Nová 1",
        postalCode: "11000",
        city: "Praha",
      })
      const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } })
      expect(stored.invoiceCustomer).toMatchObject({ name: "Spolek, z. s.", city: "Liberec" })

      // Billed after the details were complete: the invoice is of the details of that moment.
      const next = await newEvent(organizationId, "2020-10-03")
      await bill(next.event.id)
      const nextStored = await prisma.event.findUniqueOrThrow({ where: { id: next.event.id } })
      expect(nextStored.invoiceCustomer).toMatchObject({ name: "Přejmenovaný spolek" })
    })

    it("captures the first complete address even when billing and saving overlap", async () => {
      await prisma.organization.update({
        where: { id: organizationId },
        data: {
          billingName: null,
          billingIco: null,
          billingStreet: null,
          billingPostalCode: null,
          billingCity: null,
        },
      })
      const { event } = await newEvent(organizationId, "2020-10-05")
      const [billed, saved] = await Promise.all([
        bill(event.id),
        send(detailsPath(organizationId), organizer, "PUT", {
          name: "První spolek",
          street: "Horská 1",
          postalCode: "46001",
          city: "Liberec",
        }),
      ])
      expect(billed.status).toBe(200)
      expect(saved.status).toBe(200)
      expect((await fee(event.id)).billing.invoiceAvailable).toBe(true)
      await send(detailsPath(organizationId), organizer, "PUT", {
        name: "Druhý spolek",
        street: "Nová 1",
        postalCode: "11000",
        city: "Praha",
      })
      const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } })
      expect(stored.invoiceCustomer).toMatchObject({ name: "První spolek", city: "Liberec" })
    })

    it("is refused to another organization's organizer", async () => {
      const { event } = await newEvent(organizationId, "2020-10-04")
      await bill(event.id)
      expect((await send(`/organizer/events/${event.id}/fee/invoice`, otherOrganizer)).status).toBe(
        403,
      )
    })
  })

  it("preserves the invoice and modules when the free predecessor is deleted", async () => {
    await prisma.organization.update({
      where: { id: organizationId },
      data: { createdAt: new Date("2999-01-01") },
    })
    await send(detailsPath(organizationId), organizer, "PUT", {
      name: "Spolek",
      street: "Horská 1",
      postalCode: "46001",
      city: "Liberec",
    })
    const first = await prisma.event.create({
      data: {
        organizationId,
        name: "Free predecessor",
        publicToken: `billing-${randomUUID()}`,
        createdAt: new Date("1980-01-01"),
      },
    })
    const { event } = await newEvent(organizationId, "2020-11-02", 2)
    await prisma.event.update({
      where: { id: event.id },
      data: { createdAt: new Date("1981-01-01") },
    })
    expect((await bill(event.id, admin, 90)).status).toBe(200)
    const before = await fee(event.id)
    expect(before.billing.paymentSpayd).toBeTruthy()
    expect((await send(`/organizer/events/${first.id}`, organizer, "DELETE")).status).toBe(204)
    const after = await fee(event.id)
    expect((await send(`/organizer/events/${event.id}/fee/invoice`, organizer)).status).toBe(200)
    expect(after).toMatchObject({
      isFree: false,
      feeCzk: 90,
      billing: {
        status: "BILLED",
        invoiceNumber: before.billing.invoiceNumber,
        paymentSpayd: before.billing.paymentSpayd,
      },
    })
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } })
    expect(stored).toMatchObject({ documentsLogisticsEnabled: false, economicsEnabled: false })
    const detail = (await (await send(`/admin/organizations/${organizationId}`, admin)).json()) as {
      events: { eventId: string; billing: Billing | null }[]
    }
    expect(detail.events.find((item) => item.eventId === event.id)?.billing?.status).toBe("BILLED")
    expect((await pay(event.id)).status).toBe(200)
    expect((await fee(event.id)).billing.status).toBe("PAID")
  })
})
