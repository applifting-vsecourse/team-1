import { randomUUID } from "node:crypto"
import { PrismaEmailJobRepository } from "@/core/email/queue/prisma-email-job.repository"
import { PrismaService } from "@/core/prisma/prisma.service"
import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import { variableSymbol } from "@/modules/applications/domain/variable-symbol"
import { NotificationsRepository } from "@/modules/notifications/repositories/notifications.repository"
import { PaymentsRepository } from "@/modules/payments/repositories/payments.repository"
import { toPragueWallTime } from "@/shared/domain/prague-wall-time"
import {
  allEmailsTo,
  api,
  connectTestPrisma,
  hasSentNothingTo,
  latestEmailTo,
  resetAndSeed,
  signIn,
  waitForBlockedQuery,
} from "@/test/integration/test-api"

type PaymentHistoryEntry = { kind: string; amountCzk?: number; author: string | null; at: string }

type Summary = {
  bankAccount: string
  variableSymbol: string
  amountDueCzk: number
  amountPaidCzk: number
  amountOwedCzk: number
  payableCzk: number
  refundableTermId: string | null
  terms: {
    termId: string
    termNumber: number
    variableSymbol: string
    dueCzk: number
    paidCzk: number
    owedCzk: number
    paymentStatus: string
    paymentDueAt: string | null
    refundableCzk: number
  }[]
  payments: {
    id: string
    amountCzk: number
    recordedByName: string
    cancelledAt: string | null
    correctsReceiptId: string | null
    isSummary: boolean | null
    rows: { termId: string; amountCzk: number }[]
  }[]
}

/** The queue sends asynchronously, so an older mail to the same address may still be the newest. */
async function subjectOfNextCorrection(applicantEmail: string): Promise<string | undefined> {
  const deadline = Date.now() + 5000
  for (;;) {
    const found = allEmailsTo(applicantEmail).find((mail) =>
      mail.subject.includes("Payment correction"),
    )
    if (found || Date.now() > deadline) return found?.subject
    await new Promise((wait) => setTimeout(wait, 100))
  }
}

describe("organizer payments (US-44)", () => {
  let prisma: PrismaService
  let cookie: string
  let participantCookie: string
  let foreignCookie: string
  let applicationId: string
  let accessToken: string
  let applicationNumber: number
  let eventName: string
  let eventId: string
  let organizationId: string
  let termNumbers: number[]
  /** Terms of the test application: the first is confirmed (6900), the second waitlisted (9900). */
  let termIds: string[]
  const firstTermId = (): string => termIds[0]
  let organizerId: string
  let applicantEmail: string

  const request = (
    method: string,
    suffix = "",
    body?: Record<string, unknown>,
    auth: string | undefined = cookie,
    id = applicationId,
  ): Promise<Response> =>
    fetch(api(`/organizer/applications/${id}/payments${suffix}`), {
      method,
      headers: {
        ...(auth ? { Cookie: auth } : {}),
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body:
        body === undefined
          ? undefined
          : JSON.stringify(
              method === "POST" && !suffix.endsWith("/preview")
                ? { requestId: randomUUID(), ...body }
                : body,
            ),
    })
  const summary = async (): Promise<Summary> => (await request("GET")).json()

  const asSecondOrganizer = async (
    action: (auth: string) => Promise<void>,
  ): Promise<{ id: string; name: string }> => {
    const colleague = await prisma.user.findUniqueOrThrow({
      where: { email: "organizator2@example.com" },
      select: { id: true, name: true },
    })
    const member = await prisma.organizationMember.create({
      data: { organizationId, userId: colleague.id },
    })
    try {
      await action(foreignCookie)
    } finally {
      await prisma.organizationMember.delete({ where: { id: member.id } })
    }
    return colleague
  }

  const paymentHistory = async (): Promise<PaymentHistoryEntry[]> => {
    const response = await fetch(api(`/organizer/applications/${applicationId}/history`), {
      headers: { Cookie: cookie },
    })
    expect(response.status).toBe(200)
    const { items } = (await response.json()) as { items: PaymentHistoryEntry[] }
    return items.filter(({ kind }) => kind === "PAYMENT" || kind === "PAYMENT_CANCELLED")
  }

  beforeAll(async () => {
    prisma = await connectTestPrisma()
    await resetAndSeed(prisma)
    cookie = await signIn("organizator@example.com", "password1")
    foreignCookie = await signIn("organizator2@example.com", "password2")
    participantCookie = await signIn("ucastnik@example.com", "password4")
    organizerId = (
      await prisma.user.findUniqueOrThrow({ where: { email: "organizator@example.com" } })
    ).id
  })
  afterAll(async () => {
    await prisma?.$disconnect()
  })

  beforeEach(async () => {
    applicantEmail = `payment-${randomUUID()}@example.com`
    const event = await prisma.event.findUniqueOrThrow({
      where: { publicToken: "demo-letni-kemp-2027" },
      include: { terms: { orderBy: { startsOn: "asc" } } },
    })
    const application = await prisma.application.create({
      data: {
        organizationId: event.organizationId,
        eventId: event.id,
        accessToken: `payment-test-${Date.now()}-${Math.random()}`,
        firstName: "Payment",
        lastName: "Test",
        birthDate: new Date("2000-01-01"),
        gender: "FEMALE",
        email: applicantEmail,
        consentAt: new Date(),
        terms: {
          create: event.terms.slice(0, 2).map((term, index) => ({
            organizationId: event.organizationId,
            termId: term.id,
            status: index === 0 ? "CONFIRMED" : "WAITLISTED",
            priceCzk: index === 0 ? 6900 : 9900,
          })),
        },
      },
    })
    eventId = event.id
    organizationId = event.organizationId
    termNumbers = event.terms.slice(0, 2).map((term) => term.number)
    eventName = event.name
    applicationId = application.id
    accessToken = application.accessToken
    applicationNumber = application.number
    termIds = event.terms.slice(0, 2).map((term) => term.id)
  })

  describe("reconciling a statement row when recording a payment", () => {
    const currentDay = (): Date => new Date(toPragueWallTime(new Date()).slice(0, 10))
    const statementRow = (overrides: Partial<Prisma.BankTransactionUncheckedCreateInput> = {}) =>
      prisma.bankTransaction.create({
        data: {
          organizationId,
          eventId,
          externalId: randomUUID(),
          importedById: organizerId,
          bookedOn: currentDay(),
          amountCents: 144_350,
          currency: "CZK",
          variableSymbol: variableSymbol(applicationNumber, termNumbers[0]),
          counterpartyName: "Example payer",
          message: "Example payment",
          reason: "AMOUNT_NOT_WHOLE",
          status: "UNMATCHED",
          ...overrides,
        },
      })
    const candidates = (termId?: string, auth = cookie) =>
      request(
        "GET",
        `/bank-candidates?amountCzk=1444${termId ? `&termId=${termId}` : ""}`,
        undefined,
        auth,
      )
    const reconciliation = (id: string, requestId = randomUUID()) => ({
      requestId,
      bankTransactionId: id,
      amountCzk: 1444,
      termId: firstTermId(),
    })

    it("lists only eligible rows for the selected term and the summary", async () => {
      const term = await statementRow()
      const wholeApplication = await statementRow({
        variableSymbol: variableSymbol(applicationNumber),
        amountCents: 144_500,
      })
      const anotherEvent = await prisma.event.findFirstOrThrow({
        where: { organizationId, id: { not: eventId } },
      })
      const otherTerm = await statementRow({
        variableSymbol: variableSymbol(applicationNumber, termNumbers[1]),
      })
      await Promise.all([
        statementRow({ variableSymbol: null }),
        statementRow({ currency: "EUR" }),
        statementRow({ amountCents: 144_501 }),
        statementRow({ variableSymbol: variableSymbol(applicationNumber, 999) }),
        statementRow({ eventId: anotherEvent.id }),
        statementRow({ status: "MATCHED" }),
      ])

      const response = await candidates(firstTermId())
      expect(response.status).toBe(200)
      const payload = (await response.json()) as { transactions: { id: string }[] }
      expect(payload.transactions).toHaveLength(2)
      expect(payload.transactions.find(({ id }) => id === term.id)).toMatchObject({
        amountCents: 144_350,
        bookedOn: term.bookedOn.toISOString().slice(0, 10),
        variableSymbol: term.variableSymbol,
        counterpartyName: term.counterpartyName,
        message: term.message,
        differenceCents: -50,
        isSummary: false,
      })
      expect(payload.transactions.find(({ id }) => id === wholeApplication.id)).toMatchObject({
        differenceCents: 100,
        isSummary: true,
      })
      const all = (await (await candidates()).json()) as { transactions: { id: string }[] }
      expect(all.transactions.map(({ id }) => id).sort()).toEqual(
        [term.id, otherTerm.id, wholeApplication.id].sort(),
      )
      expect((await candidates(firstTermId(), foreignCookie)).status).toBe(403)
      expect((await candidates(firstTermId(), participantCookie)).status).toBe(403)
      expect((await candidates(firstTermId(), "")).status).toBe(401)
      expect((await candidates(anotherEvent.id)).status).toBe(400)
    })

    it("records one receipt under concurrent retries and reopens its statement row on cancellation", async () => {
      const row = await statementRow()
      const input = reconciliation(row.id)
      const responses = await Promise.all([request("POST", "", input), request("POST", "", input)])
      expect(responses.map(({ status }) => status)).toEqual([204, 204])
      expect(await summary()).toMatchObject({
        amountPaidCzk: 1444,
        amountOwedCzk: 5456,
        payments: [{ id: input.requestId, amountCzk: 1444 }],
      })
      expect(
        await prisma.bankTransaction.findUniqueOrThrow({ where: { id: row.id } }),
      ).toMatchObject({
        status: "MATCHED",
        receiptId: input.requestId,
        applicationId,
        reason: "AMOUNT_NOT_WHOLE",
      })
      expect(await (await candidates(firstTermId())).json()).toEqual({ transactions: [] })

      expect((await request("DELETE", `/${input.requestId}`)).status).toBe(204)
      expect(
        await prisma.bankTransaction.findUniqueOrThrow({ where: { id: row.id } }),
      ).toMatchObject({
        status: "UNMATCHED",
        applicationId: null,
        reason: "AMOUNT_NOT_WHOLE",
      })
      expect((await request("POST", "", input)).status).toBe(409)
      expect((await summary()).amountPaidCzk).toBe(0)
    })

    it("rejects a stale or wrong selection atomically and allows recording without a selection", async () => {
      const row = await statementRow({
        variableSymbol: variableSymbol(applicationNumber, termNumbers[1]),
      })
      const wrong = await request("POST", "", reconciliation(row.id))
      expect(wrong.status).toBe(409)
      expect(await wrong.json()).toMatchObject({ code: "BANK_TRANSACTION_NOT_MATCHABLE" })
      expect((await summary()).amountPaidCzk).toBe(0)
      const usable = await statementRow()
      const original = reconciliation(usable.id)
      const { requestId, amountCzk, termId } = original
      const withoutSelection = { requestId, amountCzk, termId }
      expect((await request("POST", "", withoutSelection)).status).toBe(204)
      expect((await request("POST", "", original)).status).toBe(409)
      expect(
        await prisma.bankTransaction.findUniqueOrThrow({ where: { id: usable.id } }),
      ).toMatchObject({
        status: "UNMATCHED",
        receiptId: null,
      })
      expect((await summary()).amountPaidCzk).toBe(1444)
    })

    it("rejects a bank row from another organization without recording the payment", async () => {
      const foreign = await prisma.event.findFirstOrThrow({
        where: { organizationId: { not: organizationId } },
      })
      const row = await statementRow({
        eventId: foreign.id,
        organizationId: foreign.organizationId,
      })
      const response = await request("POST", "", reconciliation(row.id))
      expect(response.status).toBe(403)
      expect(await response.json()).toMatchObject({ code: "FORBIDDEN" })
      expect((await summary()).payments).toEqual([])
      expect(
        await prisma.bankTransaction.findUniqueOrThrow({ where: { id: row.id } }),
      ).toMatchObject({
        status: "UNMATCHED",
        receiptId: null,
      })
    })

    it("rejects removal and correction until the initial receipt and bank link both commit", async () => {
      const row = await statementRow()
      const applicationTerm = await prisma.applicationTerm.findFirstOrThrow({
        where: { applicationId, termId: firstTermId() },
      })
      const receiptId = randomUUID()
      const correction = { requestId: randomUUID(), amountCzk: 1500, termId: firstTermId() }

      await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM application WHERE id = ${applicationId} FOR UPDATE`
        await tx.payment.create({
          data: {
            organizationId,
            applicationTermId: applicationTerm.id,
            recordedById: organizerId,
            amountCzk: 1444,
            isSummary: false,
            receiptId,
          },
        })
        await tx.bankTransaction.update({
          where: { id: row.id },
          data: { status: "MATCHED", receiptId, applicationId },
        })
        const responses = await Promise.all([
          request("DELETE", `/${receiptId}`),
          request("PATCH", `/${receiptId}`, correction),
        ])
        expect(responses.map(({ status }) => status)).toEqual([403, 403])
        const repository = new PaymentsRepository(
          prisma,
          new NotificationsRepository(prisma),
          new PrismaEmailJobRepository(prisma),
        )
        expect(
          await new UnitOfWork(prisma).run((transaction) =>
            repository.correct(transaction, {
              ...correction,
              receiptId,
              applicationId,
              organizationId,
              recordedById: organizerId,
            }),
          ),
        ).toBeNull()
      })

      expect((await request("PATCH", `/${receiptId}`, correction)).status).toBe(204)
      expect(
        await prisma.bankTransaction.findUniqueOrThrow({ where: { id: row.id } }),
      ).toMatchObject({
        status: "UNMATCHED",
        receiptId,
      })
    })

    it("chooses one winner when different receipts try to reconcile the same row", async () => {
      const row = await statementRow({ variableSymbol: variableSymbol(applicationNumber) })
      const responses = await Promise.all([
        request("POST", "", reconciliation(row.id)),
        request("POST", "", reconciliation(row.id)),
      ])
      expect(responses.map(({ status }) => status).sort()).toEqual([204, 409])
      expect((await summary()).amountPaidCzk).toBe(1444)
      expect((await summary()).payments).toHaveLength(1)
    })

    it("reopens the bank row when the original manually recorded amount is corrected", async () => {
      const row = await statementRow({ variableSymbol: variableSymbol(applicationNumber) })
      const input = reconciliation(row.id)
      expect((await request("POST", "", input)).status).toBe(204)
      expect(
        (
          await request("PATCH", `/${input.requestId}`, {
            requestId: randomUUID(),
            amountCzk: 1666,
            termId: firstTermId(),
          })
        ).status,
      ).toBe(204)
      expect((await summary()).amountPaidCzk).toBe(1666)
      expect(
        await prisma.bankTransaction.findUniqueOrThrow({ where: { id: row.id } }),
      ).toMatchObject({
        status: "UNMATCHED",
        applicationId: null,
      })
    })
  })

  it("uses each term's latest confirmation, falling back to evaluation without a status change", async () => {
    await prisma.applicationTerm.updateMany({
      where: { applicationId },
      data: { evaluatedAt: new Date("2026-01-01T12:00:00Z") },
    })
    await prisma.applicationTerm.update({
      where: { applicationId_termId: { applicationId, termId: termIds[1] } },
      data: {
        status: "CONFIRMED",
        paymentPeriodStartedAt: new Date("2026-01-02T12:00:00Z"),
        statusChanges: {
          create: {
            organizationId,
            fromStatus: "WAITLISTED",
            toStatus: "CONFIRMED",
            createdAt: new Date("2026-01-05T12:00:00Z"),
          },
        },
      },
    })

    expect((await summary()).terms.map((term) => term.paymentDueAt)).toEqual([
      "2026-01-11T12:00:00.000Z",
      "2026-01-15T12:00:00.000Z",
    ])
  })

  it("records the full frozen confirmed price when amount is omitted, with the session's author", async () => {
    expect((await request("POST", "", {})).status).toBe(204)
    expect(await summary()).toMatchObject({
      amountDueCzk: 6900,
      amountPaidCzk: 6900,
      amountOwedCzk: 0,
    })
    const payment = await prisma.payment.findFirstOrThrow({
      where: { applicationTerm: { applicationId } },
    })
    expect(payment.recordedById).toBe(organizerId)
  })

  it("replaces a paid receipt atomically, preserves the original and sends e-mail 16 once", async () => {
    await request("POST", "", { amountCzk: 6900, termId: firstTermId() })
    const paidTerm = await prisma.applicationTerm.findFirstOrThrow({
      where: { applicationId, termId: firstTermId() },
    })
    expect(paidTerm.paymentPeriodStartedAt).toBeNull()
    const [original] = (await summary()).payments
    const requestId = randomUUID()
    const correction = { requestId, amountCzk: 5000, termId: firstTermId() }
    const previewResponse = await request("POST", `/${original.id}/preview`, {
      amountCzk: 5000,
      termId: firstTermId(),
    })
    expect(previewResponse.status).toBe(200)
    const preview = (await previewResponse.json()) as {
      amountOwedCzk: number
      terms: { termId: string; owedCzk: number; changeCzk: number; newPaymentDueAt?: string }[]
    }
    expect(preview).toMatchObject({
      amountOwedCzk: 1900,
      terms: expect.arrayContaining([
        expect.objectContaining({
          termId: firstTermId(),
          owedCzk: 1900,
          changeCzk: 1900,
          allocatedCzk: 5000,
        }),
      ]),
    })
    expect((await summary()).amountPaidCzk).toBe(6900)
    await latestEmailTo(applicantEmail)
    expect(allEmailsTo(applicantEmail).map((mail) => mail.subject)).toEqual([
      expect.stringMatching(/^Payment received: .+$/),
    ])
    // D-376: the period set on the event at the moment of the correction applies, not later ones.
    const setPeriod = async (paymentPeriodDays: number): Promise<number> =>
      (
        await fetch(api(`/organizer/events/${eventId}/payment-period`), {
          method: "PUT",
          headers: { Cookie: cookie, "Content-Type": "application/json" },
          body: JSON.stringify({ paymentPeriodDays }),
        })
      ).status
    const withPreview = (result: typeof preview) => ({
      ...correction,
      expectedDueDates: result.terms.flatMap(({ termId, newPaymentDueAt }) =>
        newPaymentDueAt ? [{ termId, dueAt: newPaymentDueAt }] : [],
      ),
    })
    const invalidPreview = await request("PATCH", `/${original.id}`, {
      ...correction,
      expectedDueDates: [{ termId: firstTermId(), dueAt: "2026-W01-1" }],
    })
    expect(invalidPreview.status).toBe(400)
    expect(await setPeriod(21)).toBe(200)
    const stale = await request("PATCH", `/${original.id}`, withPreview(preview))
    expect(stale.status).toBe(409)
    expect(await stale.json()).toMatchObject({ code: "PAYMENT_DUE_DATE_CHANGED" })
    expect(await summary()).toMatchObject({
      amountPaidCzk: 6900,
      payments: [{ id: original.id, cancelledAt: null }],
    })
    expect(
      (await prisma.applicationTerm.findUniqueOrThrow({ where: { id: paidTerm.id } }))
        .paymentPeriodStartedAt,
    ).toBeNull()
    const updatedPreview = await request("POST", `/${original.id}/preview`, {
      amountCzk: 5000,
      termId: firstTermId(),
    })
    const updated = (await updatedPreview.json()) as typeof preview
    expect((await request("PATCH", `/${original.id}`, withPreview(updated))).status).toBe(204)
    expect(await setPeriod(5)).toBe(200)
    const after = await summary()
    await setPeriod(10)
    expect(after).toMatchObject({ amountPaidCzk: 5000, amountOwedCzk: 1900 })
    expect(after.amountOwedCzk).toBe(preview.amountOwedCzk)
    const due = updated.terms.find((term) => term.termId === firstTermId())?.newPaymentDueAt
    expect(due).toBeDefined()
    expect(new Date(due!).toDateString()).toBe(
      new Date(after.terms[0].paymentDueAt!).toDateString(),
    )
    expect(after.terms[0].paymentStatus).toBe("PARTIALLY_PAID")
    const restartedTerm = await prisma.applicationTerm.findFirstOrThrow({
      where: { applicationId, termId: firstTermId() },
    })
    expect(new Date(after.terms[0].paymentDueAt!).getTime()).toBe(
      restartedTerm.paymentPeriodStartedAt!.getTime() + 21 * 24 * 60 * 60 * 1000,
    )
    expect(
      (
        await prisma.applicationTerm.findFirstOrThrow({
          where: { applicationId, termId: firstTermId() },
        })
      ).paymentPeriodStartedAt?.getTime(),
    ).toBeGreaterThanOrEqual(paidTerm.evaluatedAt.getTime())
    expect(after.payments).toMatchObject([
      { id: original.id, amountCzk: 6900, correctsReceiptId: null },
      { id: requestId, amountCzk: 5000, correctsReceiptId: original.id },
    ])
    expect(after.payments[0].cancelledAt).not.toBeNull()
    expect(after.payments[1].cancelledAt).toBeNull()
    expect(
      (await prisma.payment.findMany({ where: { receiptId: original.id } })).every(
        (row) => row.cancelledAt !== null,
      ),
    ).toBe(true)
    // The correction goes through the queue: wait for it to reach the console.
    for (let wait = 0; wait < 50; wait++) {
      if (allEmailsTo(applicantEmail).some((mail) => mail.subject.includes("Payment correction")))
        break
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
    expect(await subjectOfNextCorrection(applicantEmail)).toContain("Payment correction")
    expect((await request("PATCH", `/${original.id}`, withPreview(updated))).status).toBe(204)
    const stalePreview = await request("POST", `/${original.id}/preview`, {
      amountCzk: 5000,
      termId: firstTermId(),
    })
    const staleWrite = await request("PATCH", `/${original.id}`, {
      ...correction,
      requestId: randomUUID(),
    })
    for (const response of [stalePreview, staleWrite]) {
      expect(response.status).toBe(409)
      expect(await response.json()).toMatchObject({ code: "PAYMENT_RECEIPT_ALREADY_CANCELLED" })
    }
    expect((await summary()).payments).toHaveLength(2)
    expect((await summary()).terms[0].paymentDueAt).toBe(after.terms[0].paymentDueAt)
  })

  it("shows the same due date in the correction e-mail and in the app when the period changes meanwhile", async () => {
    await request("POST", "", { amountCzk: 6900, termId: firstTermId() })
    const [original] = (await summary()).payments
    const { paymentPeriodDays: previousDays } = await prisma.event.findUniqueOrThrow({
      where: { id: eventId },
      select: { paymentPeriodDays: true },
    })
    const days = previousDays + 10
    const repository = new PaymentsRepository(
      prisma,
      new NotificationsRepository(prisma),
      new PrismaEmailJobRepository(prisma),
    )
    let correction!: ReturnType<typeof repository.correct>
    // A period change holding the event lock, still uncommitted while the correction starts.
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM event WHERE id = ${eventId} FOR UPDATE`
      await tx.event.update({
        where: { id: eventId },
        data: {
          paymentPeriodDays: days,
          paymentPeriodChanges: { create: { previousDays, changedAt: new Date() } },
        },
      })
      correction = new UnitOfWork(prisma).run((transaction) =>
        repository.correct(transaction, {
          requestId: randomUUID(),
          receiptId: original.id,
          applicationId,
          organizationId,
          recordedById: organizerId,
          amountCzk: 5000,
          termId: firstTermId(),
        }),
      )
      await new Promise((resolve) => setTimeout(resolve, 700))
    })
    const result = await correction
    const appDueAt = (await summary()).terms[0].paymentDueAt
    expect(result?.debt?.terms[0]?.paymentDueAt?.toISOString()).toBe(appDueAt)
    const restarted = await prisma.applicationTerm.findFirstOrThrow({
      where: { applicationId, termId: firstTermId() },
    })
    expect(new Date(appDueAt!).getTime()).toBe(
      restarted.paymentPeriodStartedAt!.getTime() + days * 24 * 60 * 60 * 1000,
    )
    await prisma.event.update({ where: { id: eventId }, data: { paymentPeriodDays: previousDays } })
  })

  it("does not send a correction e-mail while the application already owed money", async () => {
    const previousStart = new Date("2026-01-01T12:00:00Z")
    await prisma.applicationTerm.updateMany({
      where: { applicationId, termId: firstTermId() },
      data: {
        evaluatedAt: new Date("2025-12-31T12:00:00Z"),
        paymentPeriodStartedAt: previousStart,
      },
    })
    await request("POST", "", { amountCzk: 1000, termId: firstTermId() })
    const [original] = (await summary()).payments
    expect(
      (
        await request("PATCH", `/${original.id}`, {
          requestId: randomUUID(),
          amountCzk: 2000,
          termId: firstTermId(),
        })
      ).status,
    ).toBe(204)
    expect((await summary()).amountOwedCzk).toBe(4900)
    expect((await summary()).terms[0].paymentDueAt).toBe("2026-01-11T12:00:00.000Z")
    expect(await latestEmailTo(applicantEmail, 0)).toBeUndefined()
  })

  type PaymentDetails = { terms: { termId: string; paymentDeadline: string | null }[] } | null

  const submissionDeadline = async (): Promise<string | null | undefined> => {
    const response = await fetch(api(`/public/applications/${accessToken}`))
    expect(response.status).toBe(200)
    const body = (await response.json()) as { applications: { payment: PaymentDetails }[] }
    return body.applications[0].payment?.terms.find((term) => term.termId === firstTermId())
      ?.paymentDeadline
  }

  const participantDeadline = async (detail: boolean): Promise<string | null | undefined> => {
    type ParticipantApplication = {
      id: string
      paymentDetails: PaymentDetails
    }
    const suffix = detail ? `/${applicationId}` : ""
    const response = await fetch(api(`/participant/applications${suffix}`), {
      headers: { Cookie: participantCookie },
    })
    expect(response.status).toBe(200)
    const body = (await response.json()) as ParticipantApplication | ParticipantApplication[]
    const application = Array.isArray(body) ? body.find((row) => row.id === applicationId) : body
    return application?.paymentDetails?.terms.find((term) => term.termId === firstTermId())
      ?.paymentDeadline
  }

  it.each([
    ["organizer payment detail", async () => (await summary()).terms[0].paymentDueAt],
    ["public submission status", submissionDeadline],
    ["participant application list", () => participantDeadline(false)],
    ["participant application detail", () => participantDeadline(true)],
  ] as const)(
    "reads the %s from one snapshot during a payment period change and restart",
    async (_view, readDeadline) => {
      const event = await prisma.event.create({
        data: {
          organizationId,
          name: "Payment snapshot event",
          publicToken: randomUUID(),
          terms: {
            create: {
              organizationId,
              number: 1,
              startsOn: new Date("2027-07-01"),
              endsOn: new Date("2027-07-02"),
              priceCzk: 6900,
            },
          },
        },
        include: { terms: true },
      })
      const [term] = event.terms
      termIds = [term.id]
      await prisma.applicationTerm.deleteMany({ where: { applicationId } })
      await prisma.application.update({
        where: { id: applicationId },
        data: {
          event: { connect: { id: event.id } },
          user: { connect: { email: "ucastnik@example.com" } },
          terms: {
            create: {
              organizationId,
              termId: term.id,
              status: "CONFIRMED",
              priceCzk: term.priceCzk,
              evaluatedAt: new Date("2025-12-31T12:00:00Z"),
              paymentPeriodStartedAt: new Date("2026-01-01T12:00:00Z"),
            },
          },
        },
      })
      let concurrentRead!: ReturnType<typeof readDeadline>
      await prisma.$transaction(
        async (tx) => {
          await tx.$executeRaw`LOCK TABLE application_term IN ACCESS EXCLUSIVE MODE`
          const [{ pid }] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`
          concurrentRead = readDeadline()
          await waitForBlockedQuery(prisma, pid, '"paymentReminderDeliveredAt"')

          await tx.event.update({
            where: { id: event.id },
            data: {
              paymentPeriodDays: 20,
              paymentPeriodChanges: {
                create: { previousDays: 10, changedAt: new Date("2026-01-02T11:00:00Z") },
              },
            },
          })
          await tx.applicationTerm.updateMany({
            where: { applicationId, termId: term.id },
            data: { paymentPeriodStartedAt: new Date("2026-01-02T12:00:00Z") },
          })
        },
        { timeout: 10_000 },
      )

      expect(await concurrentRead).toBe("2026-01-11T12:00:00.000Z")
      expect(await readDeadline()).toBe("2026-01-22T12:00:00.000Z")
    },
  )

  it("protects correction previews and rejects a missing receipt", async () => {
    await request("POST", "", { amountCzk: 500, termId: firstTermId() })
    const [original] = (await summary()).payments
    const suffix = `/${original.id}/preview`
    const input = { amountCzk: 700, termId: firstTermId() }
    expect((await request("POST", suffix, input, foreignCookie)).status).toBe(403)
    expect((await request("POST", suffix, input, participantCookie)).status).toBe(403)
    expect((await request("POST", suffix, input, "")).status).toBe(401)
    expect((await request("POST", `/${randomUUID()}/preview`, input)).status).toBe(403)
  })

  it("replaces all rows of a summary receipt and allocates the new amount again", async () => {
    await prisma.applicationTerm.updateMany({
      where: { applicationId, termId: termIds[1] },
      data: { status: "CONFIRMED" },
    })
    await request("POST", "", { amountCzk: 10000 })
    const [original] = (await summary()).payments
    expect(original.rows).toHaveLength(2)
    const newId = randomUUID()
    const colleague = await asSecondOrganizer(async (auth) => {
      const result = await request(
        "PATCH",
        `/${original.id}`,
        { requestId: newId, amountCzk: 16000 },
        auth,
      )
      expect(result.status).toBe(204)
    })
    const after = await summary()
    expect(after.payments).toHaveLength(2)
    expect(after.payments[0].cancelledAt).not.toBeNull()
    expect(after.payments[1]).toMatchObject({
      id: newId,
      amountCzk: 16000,
      correctsReceiptId: original.id,
      isSummary: true,
    })
    expect(after.payments[1].rows.map((row) => row.amountCzk)).toEqual([6900, 9100])
    expect(after.terms.map((term) => term.owedCzk)).toEqual([0, 800])
    expect(
      (await paymentHistory()).filter((entry) => entry.kind === "PAYMENT_CANCELLED"),
    ).toMatchObject([
      { amountCzk: 10000, author: colleague.name, at: after.payments[0].cancelledAt },
    ])
  })

  it("corrects a refund without creating a debt or e-mail", async () => {
    await request("POST", "", { amountCzk: 7400, termId: firstTermId() })
    await request("POST", "/refunds", { amountCzk: 400, termId: firstTermId() })
    const refund = (await summary()).payments[1]
    expect(
      (
        await request("PATCH", `/${refund.id}`, {
          requestId: randomUUID(),
          amountCzk: 200,
          termId: firstTermId(),
        })
      ).status,
    ).toBe(204)
    expect((await summary()).terms[0].owedCzk).toBe(-300)
    // only e-mail 8 of the first payment; neither the refund nor its correction sent anything
    await latestEmailTo(applicantEmail)
    expect(allEmailsTo(applicantEmail)).toHaveLength(1)
  })

  it("keeps the original refund active when the replacement exceeds the term overpayment", async () => {
    await request("POST", "", { amountCzk: 7400, termId: firstTermId() })
    await request("POST", "/refunds", { amountCzk: 400, termId: firstTermId() })
    const refund = (await summary()).payments[1]
    const response = await request("PATCH", `/${refund.id}`, {
      requestId: randomUUID(),
      amountCzk: 600,
      termId: firstTermId(),
    })
    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ code: "REFUND_EXCEEDS_OVERPAYMENT" })
    expect((await summary()).payments).toHaveLength(2)
    expect((await summary()).payments[1].cancelledAt).toBeNull()
    expect((await summary()).terms[0].owedCzk).toBe(-100)
  })

  it("moves a payment to another term and restores the first term's debt", async () => {
    await prisma.applicationTerm.updateMany({
      where: { applicationId, termId: termIds[1] },
      data: { status: "CONFIRMED" },
    })
    await request("POST", "", { amountCzk: 6900, termId: firstTermId() })
    const [original] = (await summary()).payments
    expect(
      (
        await request("PATCH", `/${original.id}`, {
          requestId: randomUUID(),
          amountCzk: 6900,
          termId: termIds[1],
        })
      ).status,
    ).toBe(204)
    expect((await summary()).terms.map((term) => term.owedCzk)).toEqual([6900, 3000])
    expect(await subjectOfNextCorrection(applicantEmail)).toContain("Payment correction")
  })

  it("sends e-mail 16 when removing a paid receipt creates a debt", async () => {
    await request("POST", "", { amountCzk: 6900, termId: firstTermId() })
    const [receipt] = (await summary()).payments
    expect((await request("DELETE", `/${receipt.id}`)).status).toBe(204)
    expect((await summary()).terms[0]).toMatchObject({ owedCzk: 6900, paymentStatus: "UNPAID" })
    const restarted = await prisma.applicationTerm.findFirstOrThrow({
      where: { applicationId, termId: firstTermId() },
    })
    expect(new Date((await summary()).terms[0].paymentDueAt!).getTime()).toBe(
      restarted.paymentPeriodStartedAt!.getTime() + 10 * 24 * 60 * 60 * 1000,
    )
    expect(await subjectOfNextCorrection(applicantEmail)).toContain("Payment correction")
  })

  it("sends e-mail 8 once when a payment closes the debt of the term, without an amount", async () => {
    expect((await request("POST", "", { amountCzk: 3000 })).status).toBe(204)
    expect(await hasSentNothingTo(applicantEmail)).toBe(true)
    expect((await request("POST", "", { amountCzk: 3900 })).status).toBe(204)
    const mail = await latestEmailTo(applicantEmail)
    expect(mail?.subject).toBe(`Payment received: ${eventName}`)
    expect(allEmailsTo(applicantEmail)).toHaveLength(1)
  })

  it("sends no further e-mail 8 for an overpayment or a retry", async () => {
    expect((await request("POST", "", {})).status).toBe(204)
    await latestEmailTo(applicantEmail)
    expect(allEmailsTo(applicantEmail)).toHaveLength(1)
    // already paid: a further payment (overpayment) and a retry send nothing
    const requestId = randomUUID()
    expect(
      (await request("POST", "", { requestId, amountCzk: 100, termId: firstTermId() })).status,
    ).toBe(204)
    expect(
      (await request("POST", "", { requestId, amountCzk: 100, termId: firstTermId() })).status,
    ).toBe(204)
    await latestEmailTo(applicantEmail, 500)
    expect(allEmailsTo(applicantEmail)).toHaveLength(1)
  })

  it("sends e-mail 8 when a correction raises a partial payment to the full price", async () => {
    await request("POST", "", { amountCzk: 3000, termId: firstTermId() })
    const [original] = (await summary()).payments
    expect(
      (
        await request("PATCH", `/${original.id}`, {
          requestId: randomUUID(),
          amountCzk: 6900,
          termId: firstTermId(),
        })
      ).status,
    ).toBe(204)
    await latestEmailTo(applicantEmail)
    expect(allEmailsTo(applicantEmail).map((mail) => mail.subject)).toEqual([
      expect.stringMatching(/^Payment received: .+$/),
    ])
  })

  it("sends one e-mail 8 when a summary payment closes the debt of two terms", async () => {
    await prisma.applicationTerm.updateMany({
      where: { applicationId, termId: termIds[1] },
      data: { status: "CONFIRMED" },
    })
    expect((await request("POST", "", {})).status).toBe(204)
    expect((await summary()).amountOwedCzk).toBe(0)
    await latestEmailTo(applicantEmail)
    const mails = allEmailsTo(applicantEmail)
    expect(mails).toHaveLength(1)
    expect(mails[0].subject).toBe(`Payment received: ${eventName}`)
  })

  it("sends no e-mail 8 for a payment of a waitlisted term", async () => {
    await request("POST", "", { amountCzk: 100, termId: termIds[1] })
    expect(await hasSentNothingTo(applicantEmail)).toBe(true)
  })

  it("shows who recorded a refund and who cancelled it at the stored cancellation time", async () => {
    await request("POST", "", { amountCzk: 7400, termId: firstTermId() })
    await request("POST", "/refunds", { amountCzk: 400, termId: firstTermId() })
    const refund = (await summary()).payments[1]
    const colleague = await asSecondOrganizer(async (auth) => {
      expect((await request("DELETE", `/${refund.id}`, undefined, auth)).status).toBe(204)
    })
    const row = await prisma.payment.findFirstOrThrow({ where: { receiptId: refund.id } })
    expect(row.cancelledById).toBe(colleague.id)
    expect(row.cancelledAt).not.toBeNull()
    expect((await paymentHistory()).filter((entry) => entry.amountCzk === -400)).toMatchObject([
      { kind: "PAYMENT_CANCELLED", author: colleague.name, at: row.cancelledAt?.toISOString() },
      { kind: "PAYMENT", author: refund.recordedByName, at: row.createdAt.toISOString() },
    ])
  })

  it("leaves the author unknown for a cancellation made before authors were tracked", async () => {
    await request("POST", "", { amountCzk: 1000, termId: firstTermId() })
    const cancelledAt = new Date("2026-01-02T03:04:05Z")
    await prisma.payment.updateMany({
      where: { receiptId: (await summary()).payments[0].id },
      data: { cancelledAt },
    })
    expect(await paymentHistory()).toContainEqual(
      expect.objectContaining({
        kind: "PAYMENT_CANCELLED",
        author: null,
        at: cancelledAt.toISOString(),
      }),
    )
  })

  it("keeps each instalment in history and cancels only the selected receipt", async () => {
    expect((await request("POST", "", { amountCzk: 3000 })).status).toBe(204)
    const partial = await summary()
    expect(partial).toMatchObject({ amountPaidCzk: 3000, amountOwedCzk: 3900 })
    expect((await request("POST", "", { amountCzk: 1000 })).status).toBe(204)
    const result = await summary()
    expect(result).toMatchObject({ amountPaidCzk: 4000, amountOwedCzk: 2900 })
    expect(result.payments.map((p) => p.amountCzk)).toEqual([3000, 1000])
    expect((await request("DELETE", `/${result.payments[1].id}`)).status).toBe(204)
    const cancelled = await summary()
    expect(cancelled).toMatchObject({ amountPaidCzk: 3000, amountOwedCzk: 3900 })
    expect(cancelled.payments).toEqual(partial.payments)
  })

  it("settles only the remaining balance when the next receipt has no amount", async () => {
    await request("POST", "", { amountCzk: 3000 })
    expect((await request("POST", "", {})).status).toBe(204)
    const result = await summary()
    expect(result).toMatchObject({ amountPaidCzk: 6900, amountOwedCzk: 0 })
    expect(result.payments.map((p) => p.amountCzk)).toEqual([3000, 3900])
    expect((await request("POST", "", {})).status).toBe(400)
    expect((await summary()).payments).toHaveLength(2)
  })

  it.each([undefined, 3000])(
    "does not restore a cancelled payment on retry (%s)",
    async (amountCzk) => {
      const requestId = randomUUID()
      expect((await request("POST", "", { requestId, amountCzk })).status).toBe(204)
      expect((await request("DELETE", `/${requestId}`)).status).toBe(204)
      // A lost response can be retried after another organizer has cancelled the entry.
      expect((await request("POST", "", { requestId, amountCzk })).status).toBe(204)
      expect(await summary()).toMatchObject({ amountPaidCzk: 0, amountOwedCzk: 6900, payments: [] })
      expect((await request("POST", "", { requestId, amountCzk: 1000 })).status).toBe(409)
      expect((await request("DELETE", `/${requestId}`)).status).toBe(403)
      expect(
        (await prisma.payment.findFirstOrThrow({ where: { receiptId: requestId } })).cancelledAt,
      ).not.toBeNull()
      // A genuinely new submission still settles the full remaining balance.
      expect((await request("POST", "", {})).status).toBe(204)
      expect((await summary()).amountPaidCzk).toBe(6900)
    },
  )

  it("does not restore a cancelled refund on retry or count it against a new refund", async () => {
    await request("POST", "", { amountCzk: 7400 })
    const requestId = randomUUID()
    expect(
      (await request("POST", "/refunds", { termId: firstTermId(), requestId, amountCzk: 500 }))
        .status,
    ).toBe(204)
    expect((await request("DELETE", `/${requestId}`)).status).toBe(204)
    expect(
      (await request("POST", "/refunds", { termId: firstTermId(), requestId, amountCzk: 500 }))
        .status,
    ).toBe(204)
    expect(await summary()).toMatchObject({ amountPaidCzk: 7400, amountOwedCzk: -500 })
    expect((await summary()).payments).toHaveLength(1)
    expect(
      (await request("POST", "/refunds", { termId: firstTermId(), requestId, amountCzk: 200 }))
        .status,
    ).toBe(409)
    expect((await request("POST", "", { requestId, amountCzk: 500 })).status).toBe(409)
    expect(
      (await request("POST", "/refunds", { termId: firstTermId(), amountCzk: 500 })).status,
    ).toBe(204)
    expect((await summary()).amountOwedCzk).toBe(0)
  })

  it("excludes cancelled payments from the participant list and detail", async () => {
    const participant = await prisma.user.findUniqueOrThrow({
      where: { email: "ucastnik@example.com" },
    })
    await prisma.application.update({
      where: { id: applicationId },
      data: { userId: participant.id },
    })
    const requestId = randomUUID()
    await request("POST", "", { requestId, amountCzk: 3000 })
    await request("POST", "", { amountCzk: 1000 })
    expect((await request("DELETE", `/${requestId}`)).status).toBe(204)
    for (const suffix of ["", `/${applicationId}`]) {
      const response = await fetch(api(`/participant/applications${suffix}`), {
        headers: { Cookie: participantCookie },
      })
      expect(response.status).toBe(200)
      const body = await response.json()
      const application = suffix
        ? body
        : body.find((row: { id: string }) => row.id === applicationId)
      expect(application).toMatchObject({ amountPaidCzk: 1000, amountOwedCzk: 5900 })
    }
  })

  it("keeps an overpayment visible as negative debt, including additional receipts", async () => {
    await request("POST", "", { amountCzk: 7000 })
    const result = await summary()
    expect(result.amountOwedCzk).toBe(-100)
    await request("POST", "", { amountCzk: 200 })
    expect(await summary()).toMatchObject({ amountPaidCzk: 7200, amountOwedCzk: -300 })
    const overpaid = await summary()
    expect(overpaid.refundableTermId).toBe(firstTermId())
    expect(overpaid.terms.find((term) => term.termId === firstTermId())?.refundableCzk).toBe(300)
    expect((await summary()).payments).toHaveLength(2)
  })

  it("serializes simultaneous submissions so a double click cannot record two payments", async () => {
    const requestId = randomUUID()
    const results = await Promise.all([
      request("POST", "", { requestId }),
      request("POST", "", { requestId }),
    ])
    expect(results.map((r) => r.status)).toEqual([204, 204])
    expect((await summary()).payments).toHaveLength(1)
  })

  it("records partial and full refunds independently and allows cancelling a mistaken refund", async () => {
    await request("POST", "", { amountCzk: 7400 })
    const requestId = randomUUID()
    expect(
      (await request("POST", "/refunds", { termId: firstTermId(), requestId, amountCzk: 200 }))
        .status,
    ).toBe(204)
    expect(
      (await request("POST", "/refunds", { termId: firstTermId(), requestId, amountCzk: 200 }))
        .status,
    ).toBe(204)
    expect(
      (await request("POST", "/refunds", { termId: firstTermId(), requestId, amountCzk: 300 }))
        .status,
    ).toBe(409)
    expect(await summary()).toMatchObject({ amountPaidCzk: 7200, amountOwedCzk: -300 })
    expect(
      (await request("POST", "/refunds", { termId: firstTermId(), amountCzk: 300 })).status,
    ).toBe(204)
    const result = await summary()
    expect(result).toMatchObject({ amountPaidCzk: 6900, amountOwedCzk: 0 })
    expect(result.payments.map((p) => p.amountCzk)).toEqual([7400, -200, -300])
    expect(result.refundableTermId).toBeNull()
    expect(
      (await prisma.payment.findFirstOrThrow({ where: { receiptId: requestId } })).recordedById,
    ).toBe(organizerId)
    expect((await request("DELETE", `/${requestId}`)).status).toBe(204)
    expect((await summary()).amountOwedCzk).toBe(-200)
  })

  it("serializes refunds so concurrent requests cannot exceed the overpayment", async () => {
    await request("POST", "", { amountCzk: 7400 })
    const responses = await Promise.all([
      request("POST", "/refunds", { termId: firstTermId(), amountCzk: 300 }),
      request("POST", "/refunds", { termId: firstTermId(), amountCzk: 300 }),
    ])
    expect(responses.map((r) => r.status).sort()).toEqual([204, 409])
    expect((await summary()).amountOwedCzk).toBe(-200)
  })

  it.each([undefined, null, 0, -1, 0.5, 501, "200"])(
    "rejects invalid or excessive refund %s",
    async (amountCzk) => {
      await request("POST", "", { amountCzk: 7400 })
      const response = await request("POST", "/refunds", { termId: firstTermId(), amountCzk })
      expect(response.status).toBe(amountCzk === 501 ? 409 : 400)
      expect((await summary()).payments).toHaveLength(1)
    },
  )

  it("rejects refunds without an overpayment and receipt UUID reuse as a refund", async () => {
    expect(
      (await request("POST", "/refunds", { termId: firstTermId(), amountCzk: 1 })).status,
    ).toBe(409)
    const requestId = randomUUID()
    await request("POST", "", { requestId, amountCzk: 7400 })
    expect(
      (await request("POST", "/refunds", { termId: firstTermId(), requestId, amountCzk: 7400 }))
        .status,
    ).toBe(409)
  })

  it("keeps independent concurrent payments even when their amounts match", async () => {
    const results = await Promise.all([
      request("POST", "", { amountCzk: 3000 }),
      request("POST", "", { amountCzk: 3000 }),
    ])
    expect(results.map((r) => r.status)).toEqual([204, 204])
    expect((await summary()).payments).toHaveLength(2)
    expect((await summary()).amountPaidCzk).toBe(6000)
  })

  it("does not reuse a submission id to overwrite an earlier receipt", async () => {
    const requestId = randomUUID()
    await request("POST", "", { requestId, amountCzk: 3000 })
    expect((await request("POST", "", { requestId, amountCzk: 1000 })).status).toBe(409)
    expect((await summary()).amountPaidCzk).toBe(3000)
    expect((await summary()).payments).toHaveLength(1)
  })

  it.each([0, -1, 0.5, 2147483648, "3000", null])(
    "rejects invalid amount %s",
    async (amountCzk) => {
      expect((await request("POST", "", { amountCzk })).status).toBe(400)
      expect((await summary()).payments).toHaveLength(0)
    },
  )

  it.each([undefined, null, "not-a-uuid"])(
    "rejects missing or invalid submission id %s",
    async (requestId) => {
      expect((await request("POST", "", { requestId, amountCzk: 3000 })).status).toBe(400)
    },
  )

  it("returns the participant's date of birth and gender and the applicant's contact", async () => {
    expect(await summary()).toMatchObject({
      birthDate: "2000-01-01",
      gender: "FEMALE",
      email: applicantEmail,
    })
    const foreign = await request("GET", "", undefined, foreignCookie)
    expect(foreign.status).toBe(403)
    expect(JSON.stringify(await foreign.json())).not.toContain(applicantEmail)
  })

  it("rejects supplied author fields", async () => {
    expect((await request("POST", "", { amountCzk: 3000, recordedById: "other" })).status).toBe(400)
  })

  it("previews a payment without saving it, only to the organization of the application", async () => {
    const preview = (query: string, auth = cookie) =>
      request("GET", `/preview?${query}`, undefined, auth)
    const response = await preview("amountCzk=7000")
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      paidCzk: 7000,
      debtCzk: 0,
      overpaymentCzk: 100,
      isOverpaymentIncrease: true,
    })
    expect(await (await preview(`amountCzk=900&termId=${firstTermId()}`)).json()).toMatchObject({
      debtCzk: 6000,
      overpaymentCzk: 0,
    })
    expect((await preview("amountCzk=900&termId=missing")).status).toBe(400)
    expect((await preview("amountCzk=0")).status).toBe(400)
    expect((await preview("amountCzk=900", foreignCookie)).status).toBe(403)
    expect((await preview("amountCzk=900", participantCookie)).status).toBe(403)
    expect((await preview("amountCzk=900", "")).status).toBe(401)
    expect((await summary()).payments).toEqual([])
  })

  it("protects reads and mutations from anonymous users, participants and foreign organizers", async () => {
    await request("POST", "", {})
    const payment = (await summary()).payments[0]
    for (const [auth, status] of [
      ["", 401],
      [participantCookie, 403],
      [foreignCookie, 403],
    ] as const) {
      for (const [method, suffix, body] of [
        ["GET", "", undefined],
        ["POST", "", {}],
        ["POST", "/refunds", { amountCzk: 100 }],
        ["DELETE", `/${payment.id}`, undefined],
        ["PATCH", `/${payment.id}`, { requestId: randomUUID(), amountCzk: 100 }],
      ] as const) {
        const response = await request(method, suffix, body, auth)
        expect(response.status).toBe(status)
        if (status === 403)
          expect(await response.json()).toEqual({
            statusCode: 403,
            code: "FORBIDDEN",
            message: "Forbidden",
          })
      }
    }
    expect((await summary()).amountPaidCzk).toBe(6900)
  })

  it("does not modify a payment through a different application or unknown id", async () => {
    await request("POST", "", {})
    const payment = (await summary()).payments[0]
    const other = await prisma.application.findFirstOrThrow({
      where: {
        id: { not: applicationId },
        organization: { members: { some: { userId: organizerId } } },
      },
    })
    expect((await request("DELETE", `/${payment.id}`, undefined, cookie, other.id)).status).toBe(
      403,
    )
    expect((await request("GET", "", undefined, cookie, "missing")).status).toBe(403)
    expect((await summary()).amountPaidCzk).toBe(6900)
  })

  describe("payments per application in a term (US-137)", () => {
    /** The waitlisted second term gets confirmed, e.g. after a place was freed. */
    const confirmSecondTerm = (): Promise<unknown> =>
      prisma.applicationTerm.updateMany({
        where: { applicationId, termId: termIds[1] },
        data: { status: "CONFIRMED" },
      })
    const pay = (body: Record<string, unknown>): Promise<Response> => request("POST", "", body)

    it("derives the variable symbols from the application and term numbers", async () => {
      await confirmSecondTerm()
      const result = await summary()
      expect(result.variableSymbol).toBe(String(applicationNumber * 1000))
      expect(result.terms.map((term) => term.variableSymbol)).toEqual(
        result.terms.map((term) => String(applicationNumber * 1000 + term.termNumber)),
      )
    })

    it("returns the account of the organization next to the per-term amounts (US-110)", async () => {
      await confirmSecondTerm()
      const application = await prisma.application.findUniqueOrThrow({
        where: { id: applicationId },
        include: { organization: { select: { bankAccount: true } } },
      })
      const result = await summary()
      expect(result.bankAccount).toBe(application.organization.bankAccount)
      expect(result.terms.map((term) => [term.dueCzk, term.paidCzk, term.owedCzk])).toEqual([
        [6900, 0, 6900],
        [9900, 0, 9900],
      ])
    })

    it("keeps the first term paid and puts the debt only on the later confirmed one", async () => {
      expect((await pay({ termId: firstTermId() })).status).toBe(204)
      // The second term is a substitute: nothing is due on it yet.
      expect(await summary()).toMatchObject({ amountDueCzk: 6900, amountOwedCzk: 0, payableCzk: 0 })

      await confirmSecondTerm()
      const result = await summary()
      expect(result.terms.map((term) => [term.paymentStatus, term.owedCzk])).toEqual([
        ["PAID", 0],
        ["UNPAID", 9900],
      ])
      expect(result.payableCzk).toBe(9900)

      expect((await pay({ termId: termIds[1] })).status).toBe(204)
      expect(await summary()).toMatchObject({ amountOwedCzk: 0, payableCzk: 0 })
    })

    it("splits a summary payment from the earliest term, one receipt with several rows", async () => {
      await confirmSecondTerm()
      expect((await pay({ amountCzk: 10000 })).status).toBe(204)
      const result = await summary()
      expect(result.payments).toHaveLength(1)
      expect(result.payments[0].amountCzk).toBe(10000)
      expect(result.payments[0].rows.map((row) => [row.termId, row.amountCzk])).toEqual([
        [termIds[0], 6900],
        [termIds[1], 3100],
      ])
      expect(result.terms.map((term) => term.owedCzk)).toEqual([0, 6800])
      const rows = await prisma.payment.findMany({ where: { applicationTerm: { applicationId } } })
      expect(new Set(rows.map((row) => row.receiptId)).size).toBe(1)
    })

    it("marks both confirmed terms paid after one exact summary payment", async () => {
      await confirmSecondTerm()
      expect((await pay({ amountCzk: 16800 })).status).toBe(204)
      const result = await summary()
      expect(result.payments).toHaveLength(1)
      expect(result.payments[0].rows.map((row) => [row.termId, row.amountCzk])).toEqual([
        [termIds[0], 6900],
        [termIds[1], 9900],
      ])
      expect(result.terms.map((term) => [term.paymentStatus, term.owedCzk])).toEqual([
        ["PAID", 0],
        ["PAID", 0],
      ])
      expect(result.payableCzk).toBe(0)
    })

    it("leaves a shortfall on the later term and an overpayment on the last confirmed one", async () => {
      await confirmSecondTerm()
      await pay({ amountCzk: 7000 })
      expect((await summary()).terms.map((term) => term.owedCzk)).toEqual([0, 9800])
      await pay({}) // omitted amount settles the whole current debt
      const settled = await summary()
      expect(settled).toMatchObject({ amountOwedCzk: 0, payableCzk: 0 })

      await pay({ amountCzk: 500 })
      expect((await summary()).terms.map((term) => term.owedCzk)).toEqual([0, -500])
    })

    it("cancels the whole receipt of a summary payment and gives the debt back to both terms", async () => {
      await confirmSecondTerm()
      await pay({ amountCzk: 10000 })
      const [receipt] = (await summary()).payments
      expect((await request("DELETE", `/${receipt.id}`)).status).toBe(204)
      const result = await summary()
      expect(result.payments).toEqual([])
      expect(result.terms.map((term) => term.owedCzk)).toEqual([6900, 9900])
      // The rows stay, cancelled, for idempotent retries.
      const rows = await prisma.payment.findMany({ where: { receiptId: receipt.id } })
      expect(rows).toHaveLength(2)
      expect(rows.every((row) => row.cancelledAt !== null)).toBe(true)
    })

    it("records a payment of a term without debt as that term's overpayment", async () => {
      expect((await pay({ termId: termIds[1], amountCzk: 300 })).status).toBe(204)
      const result = await summary()
      expect(result.terms[1]).toMatchObject({ owedCzk: -300, paymentStatus: "OVERPAID" })
      expect(result.payableCzk).toBe(6900)
      // Owed over the application is due − paid, the payable amount does not set it off (D-088).
      expect(result.amountOwedCzk).toBe(6600)
    })

    it("settles only the remaining debt of one term when the amount is omitted", async () => {
      await confirmSecondTerm()
      await pay({ termId: firstTermId(), amountCzk: 1000 })
      expect((await pay({ termId: firstTermId() })).status).toBe(204)
      expect((await summary()).terms.map((term) => term.owedCzk)).toEqual([0, 9900])
      expect((await pay({ termId: firstTermId() })).status).toBe(400)
    })

    it("retries a summary payment without adding rows and rejects another amount", async () => {
      await confirmSecondTerm()
      const requestId = randomUUID()
      expect((await pay({ requestId, amountCzk: 10000 })).status).toBe(204)
      expect((await pay({ requestId, amountCzk: 10000 })).status).toBe(204)
      expect((await pay({ requestId, amountCzk: 9000 })).status).toBe(409)
      expect((await pay({ requestId, amountCzk: 10000, termId: firstTermId() })).status).toBe(409)
      const rows = await prisma.payment.findMany({ where: { receiptId: requestId } })
      expect(rows).toHaveLength(2)
    })

    it("serializes simultaneous summary payments", async () => {
      await confirmSecondTerm()
      const results = await Promise.all([pay({ amountCzk: 9000 }), pay({ amountCzk: 9000 })])
      expect(results.map((r) => r.status)).toEqual([204, 204])
      expect((await summary()).amountPaidCzk).toBe(18000)
      expect((await summary()).payments).toHaveLength(2)
    })

    it("needs a term for a refund and a term of this application", async () => {
      await pay({ amountCzk: 7400 })
      const noTerm = await request("POST", "/refunds", { amountCzk: 100 })
      expect(noTerm.status).toBe(400)
      expect(await noTerm.json()).toMatchObject({ code: "REFUND_TERM_REQUIRED" })

      const foreign = await prisma.term.findFirstOrThrow({
        where: { id: { notIn: termIds } },
      })
      for (const termId of [foreign.id, "missing"]) {
        const response = await request("POST", "/refunds", { termId, amountCzk: 100 })
        expect(response.status).toBe(400)
        expect(await response.json()).toMatchObject({ code: "PAYMENT_TERM_NOT_IN_APPLICATION" })
        expect((await pay({ termId, amountCzk: 100 })).status).toBe(400)
      }
      expect((await summary()).payments).toHaveLength(1)
    })

    it("limits a refund to the overpayment of its own term", async () => {
      await confirmSecondTerm()
      // 10000 → term 1 paid 6900, term 2 gets 3100 (not an overpayment).
      await pay({ amountCzk: 10000 })
      const response = await request("POST", "/refunds", { termId: termIds[1], amountCzk: 100 })
      expect(response.status).toBe(409)
      expect(await response.json()).toMatchObject({ code: "REFUND_EXCEEDS_OVERPAYMENT" })
      await pay({ termId: firstTermId(), amountCzk: 400 })
      expect(
        (await request("POST", "/refunds", { termId: firstTermId(), amountCzk: 400 })).status,
      ).toBe(204)
    })
  })
})
