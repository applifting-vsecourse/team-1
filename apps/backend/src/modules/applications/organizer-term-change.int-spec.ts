import { randomUUID } from "node:crypto"
import { PrismaEmailJobRepository } from "@/core/email/queue/prisma-email-job.repository"
import { ApplicationChange } from "@/core/email/templates/application-change"
import { PrismaService } from "@/core/prisma/prisma.service"
import { variableSymbol } from "@/modules/applications/domain/variable-symbol"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { SubstitutesRepository } from "@/modules/applications/repositories/substitutes.repository"
import { TermStatusRepository } from "@/modules/applications/repositories/term-status.repository"
import { NotificationsRepository } from "@/modules/notifications/repositories/notifications.repository"
import { buildChangeProps } from "@/modules/participants/domain/confirmation-email"
import { ApplicationChangeEmailRepository } from "@/modules/participants/repositories/application-change-email.repository"
import {
  allEmailsTo,
  api,
  connectTestPrisma,
  resetAndSeed,
  signIn,
} from "@/test/integration/test-api"
import { createElement } from "react"
import { prerender } from "react-dom/static"

// These tests render the e-mail of a change straight from the repository; no bed they free is filled.
const skipFilling = async (): Promise<void> => {}

describe("organizer changes the terms of an application (integration)", () => {
  let prisma: PrismaService
  let cookie: string
  let foreignCookie: string
  let applicationId: string
  let firstId: string
  let secondId: string
  let fullId: string
  let organizationId: string
  let eventId: string
  let organizerId: string

  const url = (suffix = ""): string =>
    api(`/organizer/applications/${applicationId}/terms${suffix}`)
  const preview = (termIds: string[], auth = cookie): Promise<Response> =>
    fetch(url(`/change-preview?termIds=${termIds.join(",")}`), { headers: { Cookie: auth } })
  const change = (
    termIds: string[],
    confirmOverCapacity?: boolean,
    auth = cookie,
  ): Promise<Response> =>
    fetch(url(), {
      method: "PUT",
      headers: { Cookie: auth, "Content-Type": "application/json" },
      body: JSON.stringify({ termIds, confirmOverCapacity }),
    })

  const term = (number: number, price: number, capacity: number, startsOn: string) => ({
    organizationId,
    number,
    name: `T${number}`,
    startsOn: new Date(startsOn),
    endsOn: new Date(startsOn),
    priceCzk: price,
    rooms: { create: [{ organizationId, name: "R", capacity, gender: "MALE" as const }] },
  })

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    cookie = await signIn("organizator@example.com", "password1")
    foreignCookie = await signIn("organizator2@example.com", "password2")
    const organization = await prisma.organization.findFirstOrThrow({
      where: { name: "Letní kemp z. s." },
    })
    organizationId = organization.id
    const organizer = await prisma.user.findUniqueOrThrow({
      where: { email: "organizator@example.com" },
    })
    organizerId = organizer.id
    const event = await prisma.event.create({
      data: {
        organizationId,
        name: "US-33 organizer change",
        publicToken: `us33-${randomUUID()}`,
        terms: {
          create: [
            term(1, 1000, 2, "2027-07-01"),
            term(2, 2000, 2, "2027-07-08"),
            term(3, 3000, 1, "2027-07-15"),
          ],
        },
      },
      include: { terms: { orderBy: { number: "asc" } } },
    })
    eventId = event.id
    ;[firstId, secondId, fullId] = event.terms.map((row) => row.id)
    const person = (firstName: string) => ({
      organizationId,
      eventId: event.id,
      accessToken: randomUUID(),
      firstName,
      lastName: "Test",
      birthDate: new Date(`2010-01-0${firstName === "Adam" ? 1 : 2}`),
      gender: "MALE" as const,
      email: `${firstName.toLowerCase()}@example.com`,
      consentAt: new Date(),
    })
    const application = await prisma.application.create({
      data: {
        ...person("Adam"),
        terms: {
          create: [{ organizationId, termId: firstId, status: "CONFIRMED", priceCzk: 1000 }],
        },
      },
      include: { terms: true },
    })
    applicationId = application.id
    await prisma.payment.create({
      data: {
        organizationId,
        applicationTermId: application.terms[0].id,
        receiptId: randomUUID(),
        amountCzk: 1000,
        recordedById: organizer.id,
      },
    })
    // Somebody else fills the one bed of the third term.
    await prisma.application.create({
      data: {
        ...person("Boris"),
        terms: {
          create: [{ organizationId, termId: fullId, status: "CONFIRMED", priceCzk: 3000 }],
        },
      },
    })
  })

  afterAll(async () => {
    await prisma?.$disconnect()
  })

  it("rejects a foreign organization and a missing session", async () => {
    expect((await preview([secondId], foreignCookie)).status).toBe(403)
    expect((await change([secondId], undefined, foreignCookie)).status).toBe(403)
    expect((await fetch(url())).status).toBe(401)
  })

  it("lists the terms of the event with the ones the application is in", async () => {
    const response = await fetch(url("/change-options"), { headers: { Cookie: cookie } })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject([
      { id: firstId, selected: true },
      { id: secondId, selected: false },
      { id: fullId, selected: false },
    ])
  })

  it("keeps the last day open but hides and rejects a term that ended before today", async () => {
    const original = await prisma.term.findUniqueOrThrow({ where: { id: secondId } })
    const today = todayInPrague(new Date())
    const yesterday = new Date(today.getTime() - 86_400_000)
    const options = async () => {
      const response = await fetch(url("/change-options"), { headers: { Cookie: cookie } })
      expect(response.status).toBe(200)
      return await response.json()
    }
    try {
      await prisma.term.update({
        where: { id: secondId },
        data: { startsOn: yesterday, endsOn: today },
      })
      expect(await options()).toContainEqual(expect.objectContaining({ id: secondId }))
      expect((await preview([secondId])).status).toBe(200)
      await prisma.term.update({ where: { id: secondId }, data: { endsOn: yesterday } })
      expect(await options()).not.toContainEqual(expect.objectContaining({ id: secondId }))
      for (const response of [await preview([secondId]), await change([secondId])]) {
        expect(response.status).toBe(409)
        expect(await response.json()).toMatchObject({ code: "TERM_ENDED" })
      }
      expect(
        await prisma.applicationTerm.count({ where: { applicationId, termId: secondId } }),
      ).toBe(0)
    } finally {
      await prisma.term.update({
        where: { id: secondId },
        data: { startsOn: original.startsOn, endsOn: original.endsOn },
      })
    }
  })

  it("previews the impact without writing", async () => {
    const response = await preview([secondId])
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      newPriceCzk: 2000,
      amountToPayCzk: 2000,
      overpaymentCzk: 1000,
      added: [{ termId: secondId, fits: true, genderCapacity: 2, genderFree: 2 }],
      removed: [{ termId: firstId, paidCzk: 1000, overpaymentCzk: 1000 }],
    })
    expect(await prisma.applicationTerm.count({ where: { applicationId } })).toBe(1)
  })

  it("rejects replacing an archived term and allows retaining it in a preview", async () => {
    const where = { applicationId, termId: firstId }
    await prisma.applicationTerm.updateMany({ where, data: { status: "ARCHIVED" } })
    try {
      const archivedPreview = await preview([secondId])
      expect(archivedPreview.status).toBe(409)
      expect(await archivedPreview.json()).toMatchObject({ code: "INVALID_STATUS_TRANSITION" })

      const archivedChange = await change([secondId])
      expect(archivedChange.status).toBe(409)
      expect(await archivedChange.json()).toMatchObject({ code: "INVALID_STATUS_TRANSITION" })

      expect((await preview([firstId, secondId])).status).toBe(200)
    } finally {
      await prisma.applicationTerm.updateMany({ where, data: { status: "CONFIRMED" } })
    }
  })

  it("does not confirm a full term without the conscious confirmation", async () => {
    expect((await (await preview([fullId])).json()).added[0]).toMatchObject({ fits: false })
    const refused = await change([fullId])
    expect(refused.status).toBe(409)
    expect(await refused.json()).toMatchObject({ code: "CAPACITY_EXCEEDED" })
    expect(
      await prisma.applicationTerm.count({ where: { applicationId, status: "CONFIRMED" } }),
    ).toBe(1)
  })

  it("changes the term, keeps the payment and logs the organizer", async () => {
    const response = await change([secondId])
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ changed: true })
    const rows = await prisma.applicationTerm.findMany({
      where: { applicationId },
      include: { payments: true },
    })
    expect(rows.find((row) => row.termId === firstId)).toMatchObject({
      status: "CANCELLED",
      payments: [{ amountCzk: 1000 }],
    })
    expect(rows.find((row) => row.termId === secondId)).toMatchObject({
      status: "CONFIRMED",
      priceCzk: 2000,
      payments: [],
    })
    const log = await prisma.applicationTermStatusChange.findFirstOrThrow({
      where: { applicationTerm: { applicationId, termId: firstId } },
      include: { changedBy: true },
    })
    expect(log).toMatchObject({ fromStatus: "CONFIRMED", toStatus: "CANCELLED" })
    expect(log.changedBy?.email).toBe("organizator@example.com")
  })

  it("uses the original price and payment when swapping back into a term that became more expensive", async () => {
    await prisma.term.update({ where: { id: firstId }, data: { priceCzk: 1500 } })
    try {
      const options = await fetch(url("/change-options"), { headers: { Cookie: cookie } })
      expect(options.status).toBe(200)
      expect(await options.json()).toContainEqual(
        expect.objectContaining({
          id: firstId,
          selected: false,
          priceCzk: 1000,
          owedAfterChangeCzk: 0,
        }),
      )
      const impact = await preview([firstId])
      expect(impact.status).toBe(200)
      expect(await impact.json()).toMatchObject({
        newPriceCzk: 1000,
        amountToPayCzk: 0,
        added: [{ termId: firstId, priceCzk: 1000, paidCzk: 1000, toPayCzk: 0, overpaymentCzk: 0 }],
        removed: [{ termId: secondId }],
      })
      expect((await change([firstId])).status).toBe(200)
      expect(
        await prisma.applicationTerm.findFirstOrThrow({
          where: { applicationId, termId: firstId },
          include: { payments: true },
        }),
      ).toMatchObject({ status: "CONFIRMED", priceCzk: 1000, payments: [{ amountCzk: 1000 }] })
    } finally {
      await prisma.term.update({ where: { id: firstId }, data: { priceCzk: 1000 } })
    }
    expect((await change([secondId])).status).toBe(200)
  })

  it("is a no-op when the selection does not change", async () => {
    expect(await (await change([secondId])).json()).toMatchObject({ changed: false })
  })

  it("confirms a full term over its capacity once the organizer confirms", async () => {
    const response = await change([fullId], true)
    expect(response.status).toBe(200)
    expect(
      await prisma.applicationTerm.count({ where: { termId: fullId, status: "CONFIRMED" } }),
    ).toBe(2)
  })

  it("does not put the application back into a cancelled term that ended yesterday (D-137)", async () => {
    const original = await prisma.term.findUniqueOrThrow({ where: { id: firstId } })
    const yesterday = new Date(todayInPrague(new Date()).getTime() - 86_400_000)
    try {
      await prisma.term.update({
        where: { id: firstId },
        data: { startsOn: yesterday, endsOn: yesterday },
      })
      const response = await change([fullId, firstId])
      expect(response.status).toBe(409)
      expect(await response.json()).toMatchObject({ code: "TERM_ENDED" })
      expect(
        await prisma.applicationTerm.findFirstOrThrow({
          where: { applicationId, termId: firstId },
        }),
      ).toMatchObject({ status: "CANCELLED" })
    } finally {
      await prisma.term.update({
        where: { id: firstId },
        data: { startsOn: original.startsOn, endsOn: original.endsOn },
      })
    }
  })

  const addOnlyFixture = async () => {
    const suffix = randomUUID()
    return prisma.application.create({
      data: {
        organizationId,
        eventId,
        accessToken: suffix,
        firstName: "Anton",
        lastName: suffix,
        birthDate: new Date("2010-01-02"),
        gender: "MALE",
        email: `organizer-term-${suffix}@example.com`,
        consentAt: new Date(),
        terms: {
          create: [{ organizationId, termId: firstId, status: "CANCELLED", priceCzk: 1000 }],
        },
      },
      include: { terms: true },
    })
  }

  const suffixUrl = (targetId: string, suffix = "") =>
    api(`/organizer/applications/${targetId}/terms${suffix}`)

  const previewAddition = (targetId: string, termId: string) =>
    fetch(suffixUrl(targetId, `/change-preview?termIds=${termId}&addOnly=true`), {
      headers: { Cookie: cookie },
    })

  const add = (targetId: string, termId: string, confirmOverCapacity = false) =>
    fetch(suffixUrl(targetId), {
      method: "PUT",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ termIds: [termId], addOnly: true, confirmOverCapacity }),
    })

  const termStatuses = async (targetId: string): Promise<unknown> => {
    const response = await fetch(suffixUrl(targetId), { headers: { Cookie: cookie } })
    expect(response.status).toBe(200)
    return response.json()
  }

  it("restores a fully paid term when no terms are active and sends one change email", async () => {
    const target = await addOnlyFixture()
    const applicationTermId = target.terms[0].id
    await prisma.payment.create({
      data: {
        organizationId,
        applicationTermId,
        receiptId: randomUUID(),
        amountCzk: 1000,
        recordedById: organizerId,
      },
    })

    await prisma.term.update({ where: { id: firstId }, data: { priceCzk: 1500 } })
    try {
      const impact = await previewAddition(target.id, firstId)
      expect(impact.status).toBe(200)
      expect(await impact.json()).toMatchObject({
        added: [{ termId: firstId, priceCzk: 1000, paidCzk: 1000, toPayCzk: 0 }],
        removed: [],
      })
      expect((await add(target.id, firstId)).status).toBe(200)
    } finally {
      await prisma.term.update({ where: { id: firstId }, data: { priceCzk: 1000 } })
    }
    expect(await termStatuses(target.id)).toEqual([
      expect.objectContaining({ termId: firstId, status: "CONFIRMED", owedCzk: 0 }),
    ])
    expect(await prisma.payment.findFirst({ where: { applicationTermId } })).toMatchObject({
      amountCzk: 1000,
    })
    expect(allEmailsTo(target.email)).toHaveLength(1)
    expect(await (await add(target.id, firstId)).json()).toMatchObject({ changed: false })
    expect(allEmailsTo(target.email)).toHaveLength(1)
  })

  it("includes only the added term and its payment details in the change email", async () => {
    const target = await addOnlyFixture()
    const existing = await prisma.term.create({
      data: {
        ...term(7, 700, 2, "2027-06-22"),
        eventId,
        name: "Existing term with unpaid balance",
      },
    })
    await prisma.applicationTerm.create({
      data: {
        applicationId: target.id,
        organizationId,
        termId: existing.id,
        status: "CONFIRMED",
        priceCzk: existing.priceCzk,
      },
    })
    const repository = new TermStatusRepository(
      prisma,
      new NotificationsRepository(prisma),
      new PrismaEmailJobRepository(prisma),
      new SubstitutesRepository(prisma),
    )

    // The console mailer logs links only, so render the message returned by the real write.
    const message = await repository.changeTermsByOrganizer(
      organizationId,
      target.id,
      [secondId],
      organizerId,
      false,
      true,
      skipFilling,
      async () => {},
    )
    if (!message || message.kind !== "TERMS_CHANGED") throw new Error("Missing change email")
    const balances = await new ApplicationChangeEmailRepository(prisma).balances(
      message.application.accessToken,
    )
    const props = buildChangeProps({ ...message, kind: message.kind }, "https://app", balances)
    const { prelude } = await prerender(createElement(ApplicationChange, props))
    const html = (await new Response(prelude).text()).replace(/[\u00a0\u202f]/g, " ")

    expect(html).toContain(">T2</")
    expect(html).toContain(">CZK 2,000</")
    expect(html).toContain(`>${variableSymbol(target.number, 2)}</`)
    expect(html).not.toContain(existing.name)
    expect(html).not.toContain(">CZK 700</")
    expect(html).not.toContain(">CZK 2,700</")
    expect(html).not.toContain(variableSymbol(target.number, existing.number))
    expect(html).not.toContain(variableSymbol(target.number))
  })

  it("keeps existing terms and requires confirmation for a full term", async () => {
    const target = await addOnlyFixture()
    expect((await add(target.id, secondId)).status).toBe(200)
    const preview = await previewAddition(target.id, fullId)
    expect(preview.status).toBe(200)
    expect(await preview.json()).toMatchObject({
      added: [{ termId: fullId, fits: false }],
      removed: [],
    })
    const refused = await add(target.id, fullId)
    expect(refused.status).toBe(409)
    expect(await refused.json()).toMatchObject({ code: "CAPACITY_EXCEEDED" })
    // Both commands can run at once and neither replaces the other's selection.
    const responses = await Promise.all([add(target.id, fullId, true), add(target.id, firstId)])
    expect(responses.map((response) => response.status)).toEqual([200, 200])
    expect(await termStatuses(target.id)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ termId: firstId, status: "CONFIRMED", owedCzk: 1000 }),
        expect.objectContaining({ termId: secondId, status: "CONFIRMED", owedCzk: 2000 }),
        expect.objectContaining({ termId: fullId, status: "CONFIRMED", owedCzk: 3000 }),
      ]),
    )
  })

  it("allows the last day in Prague and rejects adding or restoring ended or cancelled terms", async () => {
    const target = await addOnlyFixture()
    const today = todayInPrague(new Date())
    const yesterday = new Date(today)
    yesterday.setUTCDate(yesterday.getUTCDate() - 1)
    const createTerm = (number: number, day: Date, cancelledAt: Date | null = null) =>
      prisma.term.create({
        data: { ...term(number, 500, 2, day.toISOString()), eventId, cancelledAt },
      })
    const open = await createTerm(4, today)
    const ended = await createTerm(5, yesterday)
    const cancelled = await createTerm(6, today, new Date())
    const optionsResponse = await fetch(suffixUrl(target.id, "/change-options"), {
      headers: { Cookie: cookie },
    })
    const options = (await optionsResponse.json()) as { id: string; canAdd: boolean }[]
    expect(options.find((row) => row.id === open.id)?.canAdd).toBe(true)
    expect(options.some((row) => row.id === ended.id)).toBe(false)
    expect(options.some((row) => row.id === cancelled.id)).toBe(false)

    for (const unavailable of [ended, cancelled]) {
      const code = unavailable === ended ? "TERM_ENDED" : "VALIDATION_FAILED"
      expect(await (await previewAddition(target.id, unavailable.id)).json()).toMatchObject({
        code,
      })
      expect(await (await add(target.id, unavailable.id, true)).json()).toMatchObject({ code })
      await prisma.applicationTerm.create({
        data: {
          applicationId: target.id,
          organizationId,
          termId: unavailable.id,
          status: "CANCELLED",
          priceCzk: 500,
        },
      })
      expect(await (await previewAddition(target.id, unavailable.id)).json()).toMatchObject({
        code,
      })
      expect(await (await add(target.id, unavailable.id, true)).json()).toMatchObject({ code })
    }
    expect((await add(target.id, open.id)).status).toBe(200)
  })

  it.each([
    { paidCzk: 2000, owed: null },
    { paidCzk: 500, owed: ">CZK 1,500</" },
    { paidCzk: 0, owed: ">CZK 2,000</" },
  ])(
    "asks only for the remaining debt when swapping back into a restored term paid $paidCzk CZK",
    async ({ paidCzk, owed }) => {
      const number = 20 + paidCzk / 100
      const restored = await prisma.term.create({
        data: { ...term(number, 2000, 3, "2027-08-01"), eventId, name: `Restored ${paidCzk}` },
      })
      const suffix = randomUUID()
      const target = await prisma.application.create({
        data: {
          organizationId,
          eventId,
          accessToken: suffix,
          firstName: "Cyril",
          lastName: suffix,
          birthDate: new Date("2010-01-03"),
          gender: "MALE",
          email: `organizer-swap-${suffix}@example.com`,
          consentAt: new Date(),
          terms: {
            create: [
              { organizationId, termId: firstId, status: "CONFIRMED", priceCzk: 1000 },
              { organizationId, termId: restored.id, status: "CANCELLED", priceCzk: 2000 },
            ],
          },
        },
        include: { terms: true },
      })
      if (paidCzk > 0) {
        await prisma.payment.create({
          data: {
            organizationId,
            applicationTermId: target.terms.find((row) => row.termId === restored.id)!.id,
            receiptId: randomUUID(),
            amountCzk: paidCzk,
            recordedById: organizerId,
          },
        })
      }
      const repository = new TermStatusRepository(
        prisma,
        new NotificationsRepository(prisma),
        new PrismaEmailJobRepository(prisma),
        new SubstitutesRepository(prisma),
      )

      const message = await repository.changeTermsByOrganizer(
        organizationId,
        target.id,
        [restored.id],
        organizerId,
        false,
        false,
        skipFilling,
        async () => {},
      )
      if (!message || message.kind !== "TERMS_CHANGED") throw new Error("Missing change email")
      const balances = await new ApplicationChangeEmailRepository(prisma).balances(
        message.application.accessToken,
      )
      const props = buildChangeProps({ ...message, kind: message.kind }, "https://app", balances)
      const { prelude } = await prerender(createElement(ApplicationChange, props))
      const html = (await new Response(prelude).text()).replace(/[\u00a0\u202f]/g, " ")

      expect(html).toContain(`>Restored ${paidCzk}</`)
      if (owed) {
        expect(html).toContain(owed)
        expect(html).toContain(`>${variableSymbol(target.number)}</`)
      } else {
        expect(props.payment).toBeNull()
        expect(html).not.toContain(variableSymbol(target.number))
        expect(html).not.toContain(">CZK 2,000</")
      }
    },
  )
})
