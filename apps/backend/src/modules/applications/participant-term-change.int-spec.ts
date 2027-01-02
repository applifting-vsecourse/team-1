import { randomUUID } from "node:crypto"
import { PrismaService } from "@/core/prisma/prisma.service"
import { EvaluationStatus } from "@/modules/applications/domain/evaluation"
import { ParticipantTermChange } from "@/modules/applications/domain/participant-term-change"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import {
  api,
  connectTestPrisma,
  resetAndSeed,
  signIn,
  waitForBlockedQuery,
} from "@/test/integration/test-api"

describe("participant changes before cancellation starts (integration)", () => {
  let prisma: PrismaService
  let cookie: string
  let organizerCookie: string
  let applicationId: string
  let eventId: string
  let firstId: string
  let secondId: string
  let userId: string

  const options = (id = applicationId, auth = cookie): Promise<Response> =>
    fetch(api(`/participant/applications/${id}/change-options`), { headers: { Cookie: auth } })
  const change = (
    termIds: string[],
    id = applicationId,
    preview?: Omit<ParticipantTermChange, "termIds">,
    locale = "en",
  ): Promise<Response> =>
    fetch(api(`/participant/applications/${id}/terms`), {
      method: "PUT",
      headers: { Cookie: cookie, "Content-Type": "application/json", "Accept-Language": locale },
      body: JSON.stringify({ termIds, ...preview }),
    })
  const replacementPreview = (
    target: EvaluationStatus,
    source: EvaluationStatus = "CONFIRMED",
  ): Omit<ParticipantTermChange, "termIds"> => ({
    expectedCurrentTermIds: [firstId],
    expectedOutcomes: [{ termId: secondId, status: target }],
    expectedRemovedTerms: [{ termId: firstId, status: source }],
  })
  const requestChange = (
    termIds: string[],
    id = applicationId,
    expectedCurrentTermIds?: string[],
  ): Promise<Response> =>
    fetch(api(`/participant/applications/${id}/change-requests`), {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ termIds, expectedCurrentTermIds }),
    })
  const approveChange = (id: string): Promise<Response> =>
    fetch(api(`/organizer/events/${eventId}/change-requests/${id}/approve`), {
      method: "PATCH",
      headers: { Cookie: organizerCookie },
    })
  const createUnpaidApplication = async (
    organizationId: string,
    termId: string,
  ): Promise<string> => {
    const application = await prisma.application.create({
      data: {
        organizationId,
        eventId,
        userId,
        accessToken: randomUUID(),
        firstName: "Test applicant",
        lastName: randomUUID(),
        birthDate: new Date("2010-01-01"),
        gender: "MALE",
        email: "ucastnik@example.com",
        consentAt: new Date(),
        terms: {
          create: { organizationId, termId, status: "CONFIRMED", priceCzk: 1000 },
        },
      },
      select: { id: true },
    })
    return application.id
  }

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    cookie = await signIn("ucastnik@example.com", "password4")
    organizerCookie = await signIn("organizator@example.com", "password1")
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "ucastnik@example.com" } })
    const organization = await prisma.organization.findFirstOrThrow({
      where: { name: "Letní kemp z. s." },
    })
    userId = user.id
    const event = await prisma.event.create({
      data: {
        organizationId: organization.id,
        name: "US-113 participant change",
        publicToken: `us113-${randomUUID()}`,
        terms: {
          create: [
            {
              organizationId: organization.id,
              number: 1,
              name: "First",
              startsOn: new Date("2027-07-01"),
              endsOn: new Date("2027-07-07"),
              priceCzk: 1000,
              rooms: {
                create: [
                  { organizationId: organization.id, name: "A", capacity: 2, gender: "MALE" },
                ],
              },
            },
            {
              organizationId: organization.id,
              number: 2,
              name: "Second",
              startsOn: new Date("2027-07-08"),
              endsOn: new Date("2027-07-14"),
              priceCzk: 2000,
              rooms: {
                create: [
                  { organizationId: organization.id, name: "B", capacity: 2, gender: "MALE" },
                ],
              },
            },
          ],
        },
      },
      include: { terms: { orderBy: { number: "asc" } } },
    })
    eventId = event.id
    firstId = event.terms[0].id
    secondId = event.terms[1].id
    const application = await prisma.application.create({
      data: {
        organizationId: organization.id,
        eventId,
        userId,
        accessToken: randomUUID(),
        firstName: "Adam",
        lastName: "Test",
        birthDate: new Date("2010-01-01"),
        gender: "MALE",
        email: user.email,
        consentAt: new Date(),
        terms: {
          create: [
            {
              organizationId: organization.id,
              termId: firstId,
              status: "CONFIRMED",
              priceCzk: 1000,
            },
          ],
        },
      },
      include: { terms: true },
    })
    applicationId = application.id
    const organizer = await prisma.user.findUniqueOrThrow({
      where: { email: "organizator@example.com" },
    })
    await prisma.payment.create({
      data: {
        organizationId: organization.id,
        applicationTermId: application.terms[0].id,
        receiptId: randomUUID(),
        amountCzk: 1000,
        recordedById: organizer.id,
      },
    })
  })

  afterAll(async () => {
    await prisma?.$disconnect()
  })

  it("keeps a started source in the selection but allows a standalone cancellation", async () => {
    const original = await prisma.term.findUniqueOrThrow({ where: { id: firstId } })
    try {
      await prisma.term.update({
        where: { id: firstId },
        data: { startsOn: todayInPrague(new Date()) },
      })
      const body = await (await options()).json()
      expect(body.terms).toContainEqual(
        expect.objectContaining({ id: firstId, selected: true, canReplace: false }),
      )
      const replacement = await change([secondId])
      expect(replacement.status).toBe(409)
      expect(await replacement.json()).toMatchObject({ code: "TERM_STARTED" })
      expect((await change([firstId])).status).toBe(200)
      const cancelled = await change([])
      expect(cancelled.status).toBe(200)
      expect(
        await prisma.applicationTerm.findFirst({
          where: { applicationId, termId: firstId },
          select: { status: true },
        }),
      ).toEqual({ status: "CANCELLED" })
    } finally {
      await prisma.term.update({ where: { id: firstId }, data: { startsOn: original.startsOn } })
      await prisma.applicationTerm.updateMany({
        where: { applicationId, termId: firstId },
        data: { status: "CONFIRMED" },
      })
    }
  })

  it("rejects a started destination both directly and through a change request", async () => {
    const original = await prisma.term.findUniqueOrThrow({ where: { id: secondId } })
    const today = todayInPrague(new Date())
    try {
      await prisma.term.update({ where: { id: secondId }, data: { startsOn: today } })
      const response = await options()
      const body = await response.json()
      expect(body.terms).toContainEqual(expect.objectContaining({ id: firstId, selected: true }))
      expect(body.terms).not.toContainEqual(expect.objectContaining({ id: secondId }))
      const direct = await change([secondId])
      expect(direct.status).toBe(409)
      expect(await direct.json()).toMatchObject({ code: "TERM_STARTED" })

      await prisma.event.update({ where: { id: eventId }, data: { cancellationStartsOn: today } })
      const requested = await requestChange([secondId])
      expect(requested.status).toBe(409)
      expect(await requested.json()).toMatchObject({ code: "TERM_STARTED" })
      expect(
        await prisma.applicationTerm.count({ where: { applicationId, termId: secondId } }),
      ).toBe(0)
    } finally {
      await prisma.event.update({ where: { id: eventId }, data: { cancellationStartsOn: null } })
      await prisma.term.update({ where: { id: secondId }, data: { startsOn: original.startsOn } })
    }
  })

  it.each([false, true])(
    "checks the selection after acquiring the event lock, approval=%s",
    async (approval) => {
      const { organizationId } = await prisma.event.update({
        where: { id: eventId },
        data: { cancellationStartsOn: approval ? todayInPrague(new Date()) : null },
      })
      const id = await createUnpaidApplication(organizationId, firstId)
      try {
        let cancellation!: Promise<Response>
        await prisma.$transaction(
          async (tx) => {
            await tx.$queryRaw`SELECT id FROM event WHERE id = ${eventId} FOR UPDATE`
            const [{ pid }] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`
            cancellation = approval
              ? requestChange([], id, [firstId])
              : change([], id, { expectedCurrentTermIds: [firstId] })
            await waitForBlockedQuery(prisma, pid, "SELECT id FROM event")

            await tx.applicationTerm.update({
              where: { applicationId_termId: { applicationId: id, termId: firstId } },
              data: { status: "CANCELLED" },
            })
            await tx.applicationTerm.create({
              data: {
                applicationId: id,
                organizationId,
                termId: secondId,
                status: "CONFIRMED",
                priceCzk: 2000,
              },
            })
          },
          { timeout: 10_000 },
        )
        const response = await cancellation
        expect(response.status).toBe(409)
        expect(await response.json()).toMatchObject({ code: "TERM_SELECTION_CHANGED" })
        expect(await prisma.changeRequest.count({ where: { applicationId: id } })).toBe(0)
        expect(
          await prisma.applicationTerm.findMany({
            where: { applicationId: id },
            orderBy: { term: { number: "asc" } },
            select: { termId: true, status: true, statusChanges: true },
          }),
        ).toEqual([
          { termId: firstId, status: "CANCELLED", statusChanges: [] },
          { termId: secondId, status: "CONFIRMED", statusChanges: [] },
        ])
      } finally {
        await prisma.application.delete({ where: { id } })
        await prisma.event.update({ where: { id: eventId }, data: { cancellationStartsOn: null } })
      }
    },
  )

  it("keeps a newly confirmed source until the participant reconfirms the bed release", async () => {
    const { organizationId } = await prisma.event.findUniqueOrThrow({ where: { id: eventId } })
    const id = await createUnpaidApplication(organizationId, firstId)
    const where = { applicationId_termId: { applicationId: id, termId: firstId } }
    try {
      await prisma.applicationTerm.update({ where, data: { status: "WAITLISTED" } })
      const preview = await (await options(id)).json()
      expect(preview.terms).toContainEqual(
        expect.objectContaining({ id: secondId, statusAfterChange: "CONFIRMED" }),
      )
      await prisma.applicationTerm.update({ where, data: { status: "CONFIRMED" } })
      const missingSource = await change([secondId], id, {
        expectedCurrentTermIds: [firstId],
        expectedOutcomes: [{ termId: secondId, status: "CONFIRMED" }],
      })
      expect(missingSource.status).toBe(409)
      const stale = await change([secondId], id, replacementPreview("CONFIRMED", "WAITLISTED"))
      expect(stale.status).toBe(409)
      expect(await stale.json()).toMatchObject({ code: "TERM_CHANGE_OUTCOME_CHANGED" })
      expect(
        await prisma.applicationTerm.findMany({
          where: { applicationId: id },
          select: { termId: true, status: true },
        }),
      ).toEqual([{ termId: firstId, status: "CONFIRMED" }])

      const confirmed = await change([secondId], id, replacementPreview("CONFIRMED"))
      expect(confirmed.status).toBe(200)
      expect(await prisma.applicationTerm.findUniqueOrThrow({ where })).toMatchObject({
        status: "CANCELLED",
      })
    } finally {
      await prisma.application.delete({ where: { id } })
    }
  })

  it.each([
    ["en", "Reload the page"],
    ["cs", "Obnovte stránku"],
  ])("guides an old tab to reload and confirm a fresh preview in %s", async (locale, prompt) => {
    const { organizationId } = await prisma.event.findUniqueOrThrow({ where: { id: eventId } })
    const id = await createUnpaidApplication(organizationId, firstId)
    try {
      const legacy = await change([secondId], id, undefined, locale)
      expect(legacy.status).toBe(409)
      expect(await legacy.json()).toMatchObject({
        code: "TERM_CHANGE_OUTCOME_CHANGED",
        message: expect.stringContaining(prompt),
      })
      expect(
        await prisma.applicationTerm.findMany({
          where: { applicationId: id },
          select: { termId: true, status: true, statusChanges: true },
        }),
      ).toEqual([{ termId: firstId, status: "CONFIRMED", statusChanges: [] }])

      const refreshed = await (await options(id)).json()
      const target = refreshed.terms.find((term: { id: string }) => term.id === secondId)
      expect(target.statusAfterChange).toBe("CONFIRMED")
      const confirmed = await change(
        [secondId],
        id,
        replacementPreview(target.statusAfterChange),
        locale,
      )
      expect(confirmed.status).toBe(200)
      expect(
        await prisma.applicationTerm.findMany({
          where: { applicationId: id },
          orderBy: { term: { number: "asc" } },
          select: { termId: true, status: true },
        }),
      ).toEqual([
        { termId: firstId, status: "CANCELLED" },
        { termId: secondId, status: "CONFIRMED" },
      ])
    } finally {
      await prisma.application.delete({ where: { id } })
    }
  })

  it("without a date immediately replaces terms, records the cancellation and keeps the payment", async () => {
    expect(await (await options()).json()).toMatchObject({
      canChangeImmediately: true,
      terms: [
        {
          id: firstId,
          selected: true,
          priceCzk: 1000,
          paidCzk: 1000,
          owedBeforeCancellationCzk: 0,
          owedAfterCancellationCzk: 0,
          overpaymentAfterCancellationCzk: 1000,
        },
        {
          id: secondId,
          selected: false,
          priceCzk: 2000,
          owedAfterChangeCzk: 2000,
          paidCzk: 0,
          owedBeforeCancellationCzk: 0,
          owedAfterCancellationCzk: 0,
          overpaymentAfterCancellationCzk: 0,
        },
      ],
    })
    const response = await change([secondId], applicationId, replacementPreview("CONFIRMED"))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ addedTerms: [{ termId: secondId, owedCzk: 2000 }] })
    const terms = await prisma.applicationTerm.findMany({
      where: { applicationId },
      orderBy: { termId: "asc" },
      include: { payments: true },
    })
    expect(terms.find((term) => term.termId === firstId)).toMatchObject({
      status: "CANCELLED",
      payments: [{ amountCzk: 1000 }],
    })
    expect(terms.find((term) => term.termId === secondId)).toMatchObject({
      status: "CONFIRMED",
      priceCzk: 2000,
    })
    expect(
      await prisma.applicationTermStatusChange.findFirst({
        where: { applicationTerm: { applicationId, termId: firstId } },
      }),
    ).toMatchObject({ fromStatus: "CONFIRMED", toStatus: "CANCELLED", changedById: userId })
  })

  it("with a future date immediately cancels all remaining terms", async () => {
    const future = todayInPrague(new Date())
    future.setUTCDate(future.getUTCDate() + 1)
    await prisma.event.update({ where: { id: eventId }, data: { cancellationStartsOn: future } })
    const response = await change([])
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ addedTerms: [] })
    expect(
      await prisma.applicationTerm.count({
        where: { applicationId, status: { not: "CANCELLED" } },
      }),
    ).toBe(0)
  })

  it("from the start date blocks changes without making writes", async () => {
    await prisma.event.update({
      where: { id: eventId },
      data: { cancellationStartsOn: todayInPrague(new Date()) },
    })
    expect(await (await options()).json()).toMatchObject({ canChangeImmediately: false })
    const response = await change([secondId])
    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ code: "CANCELLATION_APPROVAL_REQUIRED" })
    expect(
      await prisma.applicationTerm.count({
        where: { applicationId, status: { not: "CANCELLED" } },
      }),
    ).toBe(0)
  })

  it("rejects someone else's application and an organizer session", async () => {
    expect((await options("foreign-id")).status).toBe(403)
    expect((await change([], "foreign-id")).status).toBe(403)
    expect((await options(applicationId, organizerCookie)).status).toBe(403)
  })

  it.each([
    {
      mode: "AUTOMATIC" as const,
      approval: false,
      full: false,
      fillAfterPreview: false,
      status: "CONFIRMED",
      owed: 2000,
    },
    {
      mode: "MANUAL" as const,
      approval: false,
      full: false,
      fillAfterPreview: false,
      status: "TO_EVALUATE",
      owed: 0,
    },
    {
      mode: "AUTOMATIC" as const,
      approval: false,
      full: true,
      fillAfterPreview: false,
      status: "WAITLISTED",
      owed: 0,
    },
    {
      mode: "AUTOMATIC" as const,
      approval: false,
      full: false,
      fillAfterPreview: true,
      status: "WAITLISTED",
      owed: 0,
    },
    {
      mode: "MANUAL" as const,
      approval: true,
      full: false,
      fillAfterPreview: false,
      status: "CONFIRMED",
      owed: 2000,
    },
  ])(
    "returns domain debt for $mode, approval=$approval, full=$full, fillAfterPreview=$fillAfterPreview",
    async ({ mode, approval, full, fillAfterPreview, status, owed }) => {
      const { organizationId } = await prisma.event.update({
        where: { id: eventId },
        data: {
          evaluationMode: mode,
          cancellationStartsOn: approval ? todayInPrague(new Date()) : null,
        },
      })
      const createdIds: string[] = []
      const createApplicant = async (termId: string): Promise<string> => {
        const id = await createUnpaidApplication(organizationId, termId)
        createdIds.push(id)
        return id
      }
      const fillTarget = async (): Promise<void> => {
        await createApplicant(secondId)
        await createApplicant(secondId)
      }
      try {
        const id = await createApplicant(firstId)
        if (full) await fillTarget()
        const preview = await (await options(id)).json()
        expect(preview.canChangeImmediately).toBe(!approval)
        expect(preview.terms.find((term: { id: string }) => term.id === firstId)).toMatchObject({
          paidCzk: 0,
          owedBeforeCancellationCzk: 1000,
          owedAfterCancellationCzk: 0,
        })
        expect(preview.terms.find((term: { id: string }) => term.id === secondId)).toMatchObject({
          priceCzk: 2000,
          owedAfterChangeCzk: (mode === "AUTOMATIC" || approval) && !full ? 2000 : 0,
        })
        const target = preview.terms.find((term: { id: string }) => term.id === secondId)
        if (approval) expect(target).not.toHaveProperty("statusAfterChange")
        else expect(target.statusAfterChange).toBe(fillAfterPreview ? "CONFIRMED" : status)
        if (approval) {
          const response = await requestChange([secondId], id)
          expect(response.status).toBe(201)
          const request = await response.json()
          expect((await approveChange(request.id)).status).toBe(204)
        } else {
          let outcome = target.statusAfterChange
          if (fillAfterPreview) {
            await fillTarget()
            const stale = await change([secondId], id, replacementPreview(outcome))
            expect(stale.status).toBe(409)
            expect(await stale.json()).toMatchObject({ code: "TERM_CHANGE_OUTCOME_CHANGED" })
            expect(
              await prisma.applicationTerm.findMany({
                where: { applicationId: id },
                select: { termId: true, status: true },
              }),
            ).toEqual([{ termId: firstId, status: "CONFIRMED" }])
            const refreshed = await (await options(id)).json()
            outcome = refreshed.terms.find(
              (term: { id: string }) => term.id === secondId,
            ).statusAfterChange
            expect(outcome).toBe("WAITLISTED")
          }
          const response = await change([secondId], id, replacementPreview(outcome))
          expect(response.status).toBe(200)
          expect(await response.json()).toEqual({
            addedTerms: [{ termId: secondId, owedCzk: owed }],
          })
        }
        expect(
          await prisma.applicationTerm.findUniqueOrThrow({
            where: { applicationId_termId: { applicationId: id, termId: secondId } },
          }),
        ).toMatchObject({ status, priceCzk: 2000 })
      } finally {
        await prisma.application.deleteMany({ where: { id: { in: createdIds } } })
      }
    },
  )

  it("allows approval on the target's last day when the unpaid source has ended", async () => {
    const today = todayInPrague(new Date())
    const yesterday = new Date(today.getTime() - 86_400_000)
    const originalEvent = await prisma.event.findUniqueOrThrow({ where: { id: eventId } })
    const originalTerms = await prisma.term.findMany({
      where: { id: { in: [firstId, secondId] } },
      select: { id: true, startsOn: true, endsOn: true },
    })
    const id = await createUnpaidApplication(originalEvent.organizationId, firstId)
    try {
      await prisma.event.update({ where: { id: eventId }, data: { cancellationStartsOn: today } })
      const pending = await requestChange([secondId], id)
      expect(pending.status).toBe(201)
      const request = await pending.json()

      await prisma.term.updateMany({
        where: { id: { in: [firstId, secondId] } },
        data: { startsOn: yesterday, endsOn: yesterday },
      })
      const approval = await approveChange(request.id)
      expect(approval.status).toBe(409)
      expect(await approval.json()).toMatchObject({ code: "TERM_ENDED" })
      expect(await prisma.changeRequest.findUnique({ where: { id: request.id } })).toMatchObject({
        status: "PENDING",
      })

      await prisma.term.update({ where: { id: secondId }, data: { endsOn: today } })
      expect((await approveChange(request.id)).status).toBe(204)
      expect(await prisma.changeRequest.findUnique({ where: { id: request.id } })).toMatchObject({
        status: "APPROVED",
      })
      expect(await prisma.applicationTerm.findMany({ where: { applicationId: id } })).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ termId: firstId, status: "CANCELLED" }),
          expect.objectContaining({ termId: secondId, status: "CONFIRMED" }),
        ]),
      )
    } finally {
      for (const { id: termId, startsOn, endsOn } of originalTerms) {
        await prisma.term.update({ where: { id: termId }, data: { startsOn, endsOn } })
      }
      await prisma.event.update({
        where: { id: eventId },
        data: { cancellationStartsOn: originalEvent.cancellationStartsOn },
      })
      await prisma.application.delete({ where: { id } })
    }
  })
})
