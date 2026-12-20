import { randomUUID } from "node:crypto"
import { EvaluationMode, Gender, Locale, Prisma, RoomMode } from "@/generated/prisma/client"
import { canArchiveTerm } from "@/modules/applications/domain/application-archive"
import { computeAvailablePlaces } from "@/modules/applications/domain/capacity"
import { evaluateApplication } from "@/modules/applications/domain/evaluation"
import {
  allocatePayment,
  computeAmountDue,
  computeTermOwed,
} from "@/modules/applications/domain/pricing"
import { isWaitlistExpired } from "@/modules/applications/domain/waitlist-expiry"
import { defaultCostCategories } from "@/modules/economics/domain/cost-category"
import { generateToken } from "@/shared/utils/token"

export const day = (isoDate: string): Date => new Date(`${isoDate}T00:00:00.000Z`)

export type StressRoom = {
  name: string
  capacity: number
  extraBeds?: number
  gender: Gender | null
  individual?: boolean
}

export type StressTerm = {
  name: string | null
  startsOn: string
  endsOn: string
  priceCzk: number
  roomMode?: RoomMode
  rooms: StressRoom[]
  cancelled?: boolean
}

/** How an applicant pays: the whole due, half, over, a CZK amount, several parts, or paid and refunded. */
export type StressPayment =
  | { kind: "full" }
  | { kind: "half" }
  | { kind: "over"; extraCzk: number }
  | { kind: "amount"; czk: number }
  | { kind: "parts"; count: number }
  | { kind: "refund"; extraCzk: number }

export type StressApplicant = {
  firstName: string
  lastName: string
  birthDate: string
  gender: Gender
  email: string
  phone?: string | null
  /** Indexes into the event's terms. */
  termIndexes: number[]
  userId?: string
  locale?: Locale
  submittedAt?: Date
  /** One submission: the applicant shares arrival and consent with the previous one. */
  groupWithPrevious?: boolean
  individualAccommodation?: boolean
  accommodationRequest?: string | null
  allergies?: string | null
  specialRequest?: string | null
  noMealRestrictions?: boolean
  /** Indexes into the event's meal options. */
  mealOptionIndexes?: number[]
  health?: string
  payment?: StressPayment
  /** Terms (indexes into `termIndexes`) the participant cancelled afterwards. */
  cancelledTermIndexes?: number[]
  roomWishes?: string[]
}

export type EventSpec = {
  organizationId: string
  recordedById: string
  publicToken: string
  name: string
  description?: string | null
  location?: string | null
  evaluationMode: EvaluationMode
  evaluationModePending?: boolean
  contactEmail?: string | null
  contactPhone?: string | null
  cancellationStartsOn?: string | null
  cancellationTerms?: string | null
  photo?: { fileName: string; contentType: "image/jpeg" | "image/png"; data: Uint8Array }
  mealOptions?: string[]
  terms: StressTerm[]
  applicants: StressApplicant[]
  /** First arrival and gap between applicants (default: a few minutes ago, 1 s apart). */
  arrival?: { first: Date; intervalMs: number }
}

export type BuiltEvent = {
  eventId: string
  termIds: string[]
}

const CHUNK = 1000

async function inChunks<T>(rows: T[], write: (chunk: T[]) => Promise<unknown>): Promise<void> {
  for (let i = 0; i < rows.length; i += CHUNK) await write(rows.slice(i, i + CHUNK))
}

/**
 * Builds one event with its terms, rooms and applications. Statuses come from the domain rules
 * (`evaluateApplication` over the free beds in arrival order), payments are split by `allocatePayment`,
 * so the data is what the application would have produced. Writes in bulk with preassigned ids.
 */
export async function buildEvent(
  prisma: Prisma.TransactionClient,
  spec: EventSpec,
): Promise<BuiltEvent> {
  const { organizationId } = spec
  const now = new Date()

  const event = await prisma.event.create({
    data: {
      organizationId,
      name: spec.name,
      description: spec.description ?? null,
      location: spec.location ?? null,
      publicToken: spec.publicToken,
      registrationLaunchedAt:
        !spec.evaluationModePending &&
        spec.terms.length &&
        spec.terms.every((term) => term.rooms.length)
          ? now
          : null,
      evaluationMode: spec.evaluationMode,
      costCategories: { create: defaultCostCategories(organizationId) },
      evaluationModePending: spec.evaluationModePending ?? false,
      contactEmail: spec.contactEmail ?? null,
      contactPhone: spec.contactPhone ?? null,
      publishedInCatalog: false,
      cancellationStartsOn: spec.cancellationStartsOn ? day(spec.cancellationStartsOn) : null,
      cancellationTerms: spec.cancellationTerms ?? null,
      ...(spec.photo && {
        photo: {
          create: {
            fileName: spec.photo.fileName,
            contentType: spec.photo.contentType,
            data: new Uint8Array(spec.photo.data),
          },
        },
      }),
    },
  })

  const mealOptionIds: string[] = []
  for (const [position, name] of (spec.mealOptions ?? []).entries()) {
    const option = await prisma.mealOption.create({
      data: { organizationId, eventId: event.id, name, position },
    })
    mealOptionIds.push(option.id)
  }

  // Terms get numbers 1..n in the order given; rooms are bulk-inserted.
  const terms = spec.terms.map((term, index) => ({
    spec: term,
    id: randomUUID(),
    number: index + 1,
  }))
  await prisma.term.createMany({
    data: terms.map(({ spec: term, id, number }) => ({
      id,
      organizationId,
      eventId: event.id,
      number,
      name: term.name,
      startsOn: day(term.startsOn),
      endsOn: day(term.endsOn),
      priceCzk: term.priceCzk,
      roomMode: term.roomMode ?? "GENDERED",
      cancelledAt: term.cancelled ? now : null,
      cancelReason: term.cancelled ? "Zrušeno organizátorem (stres test)." : null,
    })),
  })
  await inChunks(
    terms.flatMap(({ spec: term, id }) =>
      term.rooms.map((room) => ({
        organizationId,
        termId: id,
        name: room.name,
        capacity: room.capacity,
        extraBeds: room.extraBeds ?? 0,
        gender: room.gender,
        individual: room.individual ?? false,
      })),
    ),
    (data) => prisma.room.createMany({ data }),
  )

  // Evaluation in arrival order with the real domain rules.
  const confirmed = new Map<string, Gender[]>(terms.map((t) => [t.id, []]))
  const first = spec.arrival?.first.getTime() ?? now.getTime() - spec.applicants.length * 1000
  const interval = spec.arrival?.intervalMs ?? 1000
  let submittedAt = new Date(first)

  const applicationRows: Prisma.ApplicationCreateManyInput[] = []
  const applicationTermRows: {
    id: string
    organizationId: string
    applicationId: string
    termId: string
    status: "TO_EVALUATE" | "CONFIRMED" | "WAITLISTED" | "CANCELLED" | "ARCHIVED"
    priceCzk: number
    evaluatedAt: Date
    roomWishes: string[]
  }[] = []
  const statusChangeRows: {
    id: string
    organizationId: string
    applicationTermId: string
    fromStatus: "TO_EVALUATE" | "CONFIRMED" | "WAITLISTED" | "CANCELLED" | "ARCHIVED"
    toStatus: "TO_EVALUATE" | "CONFIRMED" | "WAITLISTED" | "CANCELLED" | "ARCHIVED"
    createdAt: Date
  }[] = []
  const paymentRows: {
    organizationId: string
    applicationTermId: string
    receiptId: string
    amountCzk: number
    recordedById: string
    createdAt: Date
  }[] = []
  const healthRows: {
    organizationId: string
    applicationId: string
    note: string
    consentAt: Date
  }[] = []
  const mealLinks: [string, string][] = []

  for (const [index, applicant] of spec.applicants.entries()) {
    if (!applicant.groupWithPrevious) {
      submittedAt = applicant.submittedAt ?? new Date(first + index * interval)
    }
    const selected = applicant.termIndexes.map((termIndex) => terms[termIndex])
    const evaluated = evaluateApplication(
      applicant.gender,
      selected.map((term) => ({
        termId: term.id,
        priceCzk: term.spec.priceCzk,
        freePlaces: term.spec.cancelled
          ? { FEMALE: 0, MALE: 0 }
          : computeAvailablePlaces(
              term.spec.rooms.map((room) => ({ ...room, extraBeds: room.extraBeds ?? 0 })),
              confirmed.get(term.id)!,
            ),
      })),
      spec.evaluationMode,
    )
    const applicationId = randomUUID()

    const finals = evaluated.map((result, position) => {
      const term = selected[position]
      let status: (typeof applicationTermRows)[number]["status"] = result.status
      const cancelledByParticipant = applicant.cancelledTermIndexes?.includes(position)
      // The app cancels waitlisted applicants from the first day of their term (US-106). Seeding
      // them that way keeps the expiry job from cancelling, and e-mailing, hundreds after start.
      const expired = status === "WAITLISTED" && isWaitlistExpired(day(term.spec.startsOn), now)
      if (term.spec.cancelled || cancelledByParticipant || expired) status = "CANCELLED"
      if (status === "CONFIRMED") confirmed.get(term.id)!.push(applicant.gender)
      return { result, term, status, position, cancelledByParticipant: !!cancelledByParticipant }
    })

    applicationRows.push({
      id: applicationId,
      organizationId,
      eventId: event.id,
      userId: applicant.userId ?? null,
      accessToken: generateToken(),
      firstName: applicant.firstName,
      lastName: applicant.lastName,
      birthDate: day(applicant.birthDate),
      gender: applicant.gender,
      email: applicant.email,
      phone: applicant.phone ?? null,
      individualAccommodation: applicant.individualAccommodation ?? false,
      accommodationRequest: applicant.accommodationRequest ?? null,
      consentAt: submittedAt,
      locale: applicant.locale ?? "cs",
      submittedAt,
      allergies: applicant.allergies ?? null,
      specialRequest: applicant.specialRequest ?? null,
      noMealRestrictions: applicant.noMealRestrictions ?? false,
    })
    if (applicant.health) {
      healthRows.push({
        organizationId,
        applicationId,
        note: applicant.health,
        consentAt: submittedAt,
      })
    }
    for (const mealIndex of applicant.mealOptionIndexes ?? []) {
      if (mealOptionIds[mealIndex]) mealLinks.push([applicationId, mealOptionIds[mealIndex]])
    }

    const dueTerms: {
      applicationTermId: string
      status: (typeof applicationTermRows)[number]["status"]
      priceCzk: number
      startsOn: Date
      termNumber: number
    }[] = []
    for (const final of finals) {
      const applicationTermId = randomUUID()
      applicationTermRows.push({
        id: applicationTermId,
        organizationId,
        applicationId,
        termId: final.term.id,
        status: final.status,
        priceCzk: final.term.spec.priceCzk,
        evaluatedAt: submittedAt,
        roomWishes: final.status === "CONFIRMED" ? (applicant.roomWishes ?? []) : [],
      })
      if (final.status === "CANCELLED") {
        statusChangeRows.push({
          id: randomUUID(),
          organizationId,
          applicationTermId,
          fromStatus: final.result.status,
          toStatus: "CANCELLED",
          createdAt: new Date(submittedAt.getTime() + 60_000),
        })
      }
      dueTerms.push({
        applicationTermId,
        status: final.status,
        priceCzk: final.term.spec.priceCzk,
        startsOn: day(final.term.spec.startsOn),
        termNumber: final.term.number,
      })
    }

    // Payments: one receipt split over the confirmed terms, the way a summary payment is.
    const amountDue = computeAmountDue(dueTerms)
    const payment = applicant.payment
    if (payment && amountDue > 0) {
      // Each receipt is split over what the terms still owe after the earlier ones.
      const paid = new Map<string, number>()
      const addReceipt = (amount: number, createdAt: Date): void => {
        const receiptId = randomUUID()
        const owing = dueTerms.map((term) => ({
          ...term,
          owedCzk: computeTermOwed(term, [{ amountCzk: paid.get(term.applicationTermId) ?? 0 }]),
        }))
        for (const row of allocatePayment(amount, owing)) {
          paid.set(row.applicationTermId, (paid.get(row.applicationTermId) ?? 0) + row.amountCzk)
          paymentRows.push({
            organizationId,
            applicationTermId: row.applicationTermId,
            receiptId,
            amountCzk: row.amountCzk,
            recordedById: spec.recordedById,
            createdAt,
          })
        }
      }
      const at = new Date(submittedAt.getTime() + 3_600_000)
      switch (payment.kind) {
        case "full":
          addReceipt(amountDue, at)
          break
        case "half":
          addReceipt(Math.max(1, Math.round(amountDue / 2)), at)
          break
        case "over":
          addReceipt(amountDue + payment.extraCzk, at)
          break
        case "amount":
          addReceipt(payment.czk, at)
          break
        case "parts": {
          // Many partial receipts, each a slice of the due (the last one pays the rest).
          const count = Math.max(1, Math.min(payment.count, amountDue))
          const slice = Math.floor(amountDue / count)
          for (let part = 0; part < count; part++) {
            const amount = part === count - 1 ? amountDue - slice * (count - 1) : slice
            if (amount > 0) addReceipt(amount, new Date(at.getTime() + part * 3_600_000))
          }
          break
        }
        case "refund": {
          // Overpaid, then the overpayment refunded as a negative row on one term.
          addReceipt(amountDue + payment.extraCzk, at)
          // Latest term first, in the reverse of `allocatePayment`'s order: it holds the overpayment.
          const [target] = dueTerms
            .filter((term) => term.status === "CONFIRMED")
            .sort(
              (a, b) => b.startsOn.getTime() - a.startsOn.getTime() || b.termNumber - a.termNumber,
            )
          if (target) {
            paymentRows.push({
              organizationId,
              applicationTermId: target.applicationTermId,
              receiptId: randomUUID(),
              amountCzk: -payment.extraCzk,
              recordedById: spec.recordedById,
              createdAt: new Date(at.getTime() + 86_400_000),
            })
          }
          break
        }
      }
    }
  }

  // Paid confirmed terms that are over are archived, as the archival job would do.
  const termsById = new Map<string, StressTerm>(terms.map((term) => [term.id, term.spec]))
  const paymentsByTerm = new Map<string, { amountCzk: number }[]>()
  for (const payment of paymentRows) {
    const ofTerm = paymentsByTerm.get(payment.applicationTermId)
    if (ofTerm) ofTerm.push(payment)
    else paymentsByTerm.set(payment.applicationTermId, [payment])
  }
  for (const row of applicationTermRows) {
    const term = termsById.get(row.termId)!
    const payments = paymentsByTerm.get(row.id) ?? []
    const ended = { ...row, endsOn: day(term.endsOn), cancelledAt: null }
    if (!term.cancelled && canArchiveTerm(ended, payments, now)) {
      row.status = "ARCHIVED"
      row.roomWishes = []
      statusChangeRows.push({
        id: randomUUID(),
        organizationId,
        applicationTermId: row.id,
        fromStatus: "CONFIRMED",
        toStatus: "ARCHIVED",
        createdAt: now,
      })
    }
  }

  // Application.number is an autoincrement: inserting in arrival order keeps the waitlist tie-breaker.
  await inChunks(applicationRows, (data) => prisma.application.createMany({ data }))
  await inChunks(applicationTermRows, (data) => prisma.applicationTerm.createMany({ data }))
  await inChunks(statusChangeRows, (data) =>
    prisma.applicationTermStatusChange.createMany({ data }),
  )
  await inChunks(paymentRows, (data) => prisma.payment.createMany({ data }))
  await inChunks(healthRows, (data) => prisma.applicationHealth.createMany({ data }))
  for (let i = 0; i < mealLinks.length; i += CHUNK) {
    const chunk = mealLinks.slice(i, i + CHUNK)
    await prisma.$executeRawUnsafe(
      `INSERT INTO "_ApplicationToMealOption" ("A","B") VALUES ${chunk.map((_, k) => `($${2 * k + 1}, $${2 * k + 2})`).join(",")} ON CONFLICT DO NOTHING`,
      ...chunk.flat(),
    )
  }

  return { eventId: event.id, termIds: terms.map((t) => t.id) }
}
