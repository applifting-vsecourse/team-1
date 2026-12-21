// Modules of an event (D-320): the base is always on, Platby, Dokumenty a logistika and Ekonomika
// are switched per event; a switched-off module is refused by the API.
import { randomUUID } from "node:crypto"
import { PrismaService } from "@/core/prisma/prisma.service"
import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { SectionVisits } from "@/modules/events/domain/module-sections"
import { EventsRepository } from "@/modules/events/repositories/events.repository"
import { api, connectTestPrisma, resetAndSeed, signIn } from "@/test/integration/test-api"

type Modules = { payments: boolean; documentsLogistics: boolean; economics: boolean }
type EventBody = { id: string; modules: Modules; modulesLocked: boolean }

describe("event modules (integration)", () => {
  let prisma: PrismaService
  let organizer: string
  let otherOrganizer: string
  let organizationId: string

  const send = (path: string, cookie?: string, method = "GET", body?: unknown): Promise<Response> =>
    fetch(api(path), {
      method,
      headers: {
        ...(cookie ? { Cookie: cookie } : {}),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  const all: Modules = { payments: true, documentsLogistics: true, economics: true }
  const none: Modules = { payments: false, documentsLogistics: false, economics: false }
  const setModules = (eventId: string, modules: Modules, cookie = organizer) =>
    send(`/organizer/events/${eventId}/modules`, cookie, "PUT", modules)
  const newEvent = async (): Promise<string> => {
    const event = await prisma.event.create({
      data: { organizationId, name: "Moduly", publicToken: `mod-${randomUUID()}` },
    })
    return event.id
  }
  const addApplication = (eventId: string) =>
    prisma.application.create({
      data: {
        organizationId,
        eventId,
        accessToken: `mod-${randomUUID()}`,
        firstName: "Dítě",
        lastName: "Moduly",
        birthDate: new Date("2012-01-01"),
        gender: "FEMALE",
        email: `mod-${randomUUID()}@example.com`,
        consentAt: new Date(),
      },
    })

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    organizer = await signIn("organizator@example.com", "password1")
    otherOrganizer = await signIn("organizator2@example.com", "password2")
    const member = await prisma.user.findUniqueOrThrow({
      where: { email: "organizator@example.com" },
      include: { memberships: true },
    })
    organizationId = member.memberships[0].organizationId
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it("keeps every module on for the events that already exist", async () => {
    const events = await prisma.event.findMany()
    expect(events.length).toBeGreaterThan(0)
    for (const event of events) {
      expect([
        event.paymentsEnabled,
        event.documentsLogisticsEnabled,
        event.economicsEnabled,
      ]).toEqual([true, true, true])
    }
  })

  it("creates an event with the base only unless modules are given", async () => {
    const response = await send("/organizer/events", organizer, "POST", { name: "Jen základ" })
    expect(response.status).toBe(201)
    expect(((await response.json()) as EventBody).modules).toEqual(none)
    const paid = await send("/organizer/events", organizer, "POST", {
      name: "S platbami",
      modules: { ...none, payments: true },
    })
    expect(((await paid.json()) as EventBody).modules).toEqual({ ...none, payments: true })
  })

  // An organization of the first organizer that has no event yet.
  const newOrganization = async (): Promise<string> => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { email: "organizator@example.com" },
    })
    const fresh = await prisma.organization.create({
      data: {
        name: `Nová ${randomUUID()}`,
        bankAccount: "2400000000/2010",
        members: { create: { userId: user.id } },
      },
    })
    return fresh.id
  }
  const freshOrganization = async (organizationId?: string) => {
    const freshId = organizationId ?? (await newOrganization())
    return async (name: string) => {
      const response = await send("/organizer/events", organizer, "POST", {
        organizationId: freshId,
        name,
      })
      expect(response.status).toBe(201)
      return (await response.json()) as EventBody & { isFree: boolean }
    }
  }

  it("does not grant or transfer free modules to a pre-rollout organization", async () => {
    const id = await newOrganization()
    await prisma.organization.update({ where: { id }, data: { createdAt: new Date("2020-01-01") } })
    const me = (await (await send("/me", organizer)).json()) as {
      organizations: { id: string; firstEventEligible: boolean }[]
    }
    expect(me.organizations.find((org) => org.id === id)?.firstEventEligible).toBe(false)
    const create = await freshOrganization(id)
    const first = await create("První")
    expect(first).toMatchObject({ isFree: false, modules: none, modulesLocked: false })
    expect((await setModules(first.id, all)).status).toBe(200)
    expect((await setModules(first.id, none)).status).toBe(200)
    const second = await create("Druhá")
    expect((await send(`/organizer/events/${first.id}`, organizer, "DELETE")).status).toBe(204)
    const remaining = await send(`/organizer/events/${second.id}`, organizer)
    expect(await remaining.json()).toMatchObject({
      isFree: false,
      modules: none,
      modulesLocked: false,
    })
  })

  // D-322: the organization's first event is free and has every module.
  it("creates the first event of an organization with every module, locked on", async () => {
    const create = await freshOrganization()

    const first = await create("První")
    expect(first).toMatchObject({ isFree: true, modules: all, modulesLocked: true })
    const off = await setModules(first.id, none)
    expect(off.status).toBe(409)
    expect(((await off.json()) as { code: string }).code).toBe("FREE_EVENT_MODULE_LOCKED")
    expect(await create("Druhá")).toMatchObject({
      isFree: false,
      modules: none,
      modulesLocked: false,
    })
  })

  it("makes the next oldest event free with every module when the first one is deleted", async () => {
    const create = await freshOrganization()
    const first = await create("První")
    const second = await create("Druhá")
    expect(second.modules).toEqual(none)
    expect((await send(`/organizer/events/${second.id}/payments`, organizer)).status).toBe(403)

    expect((await send(`/organizer/events/${first.id}`, organizer, "DELETE")).status).toBe(204)

    const event = (await (
      await send(`/organizer/events/${second.id}`, organizer)
    ).json()) as EventBody & { isFree: boolean }
    expect(event).toMatchObject({ isFree: true, modules: all, modulesLocked: true })
    expect((await send(`/organizer/events/${second.id}/payments`, organizer)).status).toBe(200)
  })

  it("marks only the menu items the deletion added to the next free event as new", async () => {
    const organizationId = await newOrganization()
    const first = await (await freshOrganization(organizationId))("První")
    const second = (await (
      await send("/organizer/events", organizer, "POST", {
        organizationId,
        name: "Druhá",
        modules: { ...none, payments: true },
      })
    ).json()) as EventBody

    expect((await send(`/organizer/events/${first.id}`, organizer, "DELETE")).status).toBe(204)

    const event = await (await send(`/organizer/events/${second.id}`, organizer)).json()
    expect((event as SectionVisits).newSections).toEqual([
      "economics",
      "meals",
      "transport",
      "program",
      "board",
    ])
  })

  it("marks a module switched off while the deletion waited for the next free event", async () => {
    const organizationId = await newOrganization()
    const create = await freshOrganization(organizationId)
    const first = await create("První")
    const second = await create("Druhá")
    await prisma.event.update({ where: { id: second.id }, data: { paymentsEnabled: true } })
    let deletion: Promise<Response> | undefined

    // What `setModules` does: holds the event lock while it writes.
    await new UnitOfWork(prisma).forEvent(second.id, async (tx) => {
      await new EventsRepository(prisma).saveModules(tx, second.id, none)
      deletion = send(`/organizer/events/${first.id}`, organizer, "DELETE")
      await new Promise((resolve) => setTimeout(resolve, 500))
    })

    expect((await deletion)?.status).toBe(204)
    const event = await (await send(`/organizer/events/${second.id}`, organizer)).json()
    expect((event as SectionVisits).newSections).toContain("payments")
  })

  it("gives every module to only one of the events created at the same moment", async () => {
    const create = await freshOrganization()

    const events = await Promise.all(["A", "B", "C", "D"].map(create))

    expect(events.filter((event) => event.modules.payments)).toHaveLength(1)
    const stored = await Promise.all(
      events.map(async (event) =>
        (await send(`/organizer/events/${event.id}`, organizer, "GET")).json(),
      ),
    )
    expect((stored as { isFree: boolean; modules: Modules }[]).filter((e) => e.isFree)).toEqual([
      expect.objectContaining({ modules: all }),
    ])
  })

  // Prisma fills `createdAt` when it inserts, so after the lock. The database default would be the
  // start of the transaction, which says nothing about who got the lock.
  it("keeps the event that got the lock first free, even if its transaction started later", async () => {
    const organizationId = await newOrganization()
    const create = await freshOrganization(organizationId)
    let second: (EventBody & { isFree: boolean }) | undefined

    const late = await new UnitOfWork(prisma).run(async (tx) => {
      second = await create("Zámek první")
      return new EventsRepository(prisma).create(tx, {
        organizationId,
        name: "Transakce první",
        description: null,
        location: null,
        publicToken: `mod-${randomUUID()}`,
        modules: none,
      })
    })

    expect(second).toMatchObject({ isFree: true, modules: all })
    const stored = await (await send(`/organizer/events/${late.id}`, organizer)).json()
    expect(stored).toMatchObject({ isFree: false, modules: none })
  })

  it("keeps menu markers separate for each organizer, section and event, including after reactivation", async () => {
    const eventId = await newEvent()
    const otherEvent = await newEvent()
    const colleague = await prisma.user.findUniqueOrThrow({
      where: { email: "organizator2@example.com" },
    })
    const membership = await prisma.organizationMember.create({
      data: { organizationId, userId: colleague.id },
    })
    const detail = async (id: string, cookie = organizer): Promise<SectionVisits> =>
      (await (await send(`/organizer/events/${id}`, cookie)).json()) as SectionVisits
    const open = (key: string, cookie = organizer): Promise<Response> =>
      send(`/organizer/events/${eventId}/sections/${key}/read`, cookie, "POST")
    try {
      expect((await detail(eventId)).newSections).toEqual([])
      expect((await open("board")).status).toBe(204)
      expect((await setModules(eventId, none)).status).toBe(200)
      expect((await open("payments")).status).toBe(400)
      expect((await open("overview")).status).toBe(400)
      const enabled = await setModules(eventId, all)
      expect(await enabled.json()).toMatchObject({
        newSections: ["payments", "economics", "meals", "transport", "program"],
      })
      expect((await detail(otherEvent)).newSections).toEqual([])
      expect((await detail(eventId, otherOrganizer)).newSections).toHaveLength(6)
      const row = await prisma.notification.findFirstOrThrow({
        where: { userId: colleague.id, kind: "CONTEXT_SECTION_ENABLED" },
      })
      expect(await (await send("/notifications", otherOrganizer)).json()).not.toContainEqual(
        expect.objectContaining({ id: row.id }),
      )
      expect((await send(`/notifications/${row.id}/read`, otherOrganizer, "POST")).status).toBe(404)
      expect((await send("/notifications/read-all", otherOrganizer, "POST")).status).toBe(204)
      expect(await (await send("/notifications/unread-count", otherOrganizer)).json()).toEqual({
        count: 0,
      })
      expect((await open("transport")).status).toBe(204)
      expect((await open("transport")).status).toBe(204)
      expect((await detail(eventId)).newSections).not.toContain("transport")
      expect((await detail(eventId, otherOrganizer)).newSections).toHaveLength(6)
      await setModules(eventId, none)
      expect((await detail(eventId)).newSections).toEqual([])
      await setModules(eventId, all)
      expect((await detail(eventId)).newSections).toEqual([
        "payments",
        "economics",
        "meals",
        "program",
      ])
      expect((await send(`/organizer/events/${eventId}`, organizer, "DELETE")).status).toBe(204)
      expect(await prisma.notification.findUnique({ where: { id: row.id } })).toBeNull()
    } finally {
      await prisma.organizationMember.delete({ where: { id: membership.id } })
    }
  })

  it("refuses marking another organization's section or marking without a session", async () => {
    const path = `/organizer/events/${await newEvent()}/sections/program/read`
    expect((await send(path, otherOrganizer, "POST")).status).toBe(403)
    expect((await send(path, "", "POST")).status).toBe(401)
  })

  it("rejects a field that is not a module, such as the base", async () => {
    const eventId = await newEvent()
    const response = await setModules(eventId, { ...all, base: false } as Modules)
    expect(response.status).toBe(400)
  })

  it("switches modules off and on while the event has no application", async () => {
    const eventId = await newEvent()
    const off = await setModules(eventId, none)
    expect(off.status).toBe(200)
    expect(((await off.json()) as EventBody).modules).toEqual(none)
    expect(((await (await setModules(eventId, all)).json()) as EventBody).modules).toEqual(all)
  })

  it("refuses switching a module off once the event has an application, but allows switching on", async () => {
    const eventId = await newEvent()
    await setModules(eventId, none)
    await addApplication(eventId)
    const on = await setModules(eventId, { ...none, payments: true })
    expect(on.status).toBe(200)
    expect(((await on.json()) as EventBody).modulesLocked).toBe(true)
    const off = await setModules(eventId, none)
    expect(off.status).toBe(409)
    expect(((await off.json()) as { code: string }).code).toBe("EVENT_MODULE_LOCKED")
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: eventId } })
    expect(stored.paymentsEnabled).toBe(true)
  })

  it("is closed to another organization and to visitors", async () => {
    const eventId = await newEvent()
    expect((await setModules(eventId, none, otherOrganizer)).status).toBe(403)
    expect((await setModules(eventId, none, "")).status).toBe(401)
  })

  describe("a switched-off module", () => {
    let eventId: string
    beforeAll(async () => {
      eventId = await newEvent()
      await setModules(eventId, none)
    })
    const code = async (response: Response) => ((await response.json()) as { code: string }).code

    it.each([
      ["payments", "/payments"],
      ["bank statements", "/bank-transactions/unmatched"],
      ["transport", "/transport"],
      ["meals", "/meals/schedule"],
      ["program", "/program"],
      ["economics", "/cost-categories"],
    ])("refuses %s with MODULE_DISABLED", async (_name, path) => {
      const response = await send(`/organizer/events/${eventId}${path}`, organizer)
      expect(response.status).toBe(403)
      expect(await code(response)).toBe("MODULE_DISABLED")
    })

    it("refuses recording an income while Ekonomika is off", async () => {
      const response = await send(`/organizer/events/${eventId}/incomes`, organizer, "POST", {
        name: "Dotace",
        amount: 1000,
        date: "2026-12-01",
      })
      expect(response.status).toBe(403)
      expect(await code(response)).toBe("MODULE_DISABLED")
    })

    it("does not tell a stranger which modules the event has", async () => {
      const response = await send(`/organizer/events/${eventId}/transport`, otherOrganizer)
      expect(response.status).toBe(403)
      expect(await code(response)).not.toBe("MODULE_DISABLED")
    })

    it("refuses the health restriction, which belongs to Dokumenty a logistika", async () => {
      const { id } = await addApplication(eventId)
      const response = await send(`/organizer/applications/${id}/health`, organizer)
      expect(response.status).toBe(403)
      expect(await code(response)).toBe("MODULE_DISABLED")
    })

    it("answers a visitor with 401, not with the state of the module", async () => {
      expect((await send(`/organizer/events/${eventId}/transport`)).status).toBe(401)
    })

    it("serves the same endpoints once the module is switched on", async () => {
      await setModules(eventId, all)
      expect((await send(`/organizer/events/${eventId}/transport`, organizer)).status).toBe(200)
      expect((await send(`/organizer/events/${eventId}/cost-categories`, organizer)).status).toBe(
        200,
      )
    })
  })
})
