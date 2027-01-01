import { randomUUID } from "node:crypto"
import { PrismaService } from "@/core/prisma/prisma.service"
import { EvaluationMode, Gender, Prisma, RoomMode, Term } from "@/generated/prisma/client"
import { computeAvailablePlaces } from "@/modules/applications/domain/capacity"
import { evaluateApplication } from "@/modules/applications/domain/evaluation"
import {
  allocatePayment,
  computeAmountDue,
  computeTermDue,
} from "@/modules/applications/domain/pricing"
import { defaultCostCategories } from "@/modules/economics/domain/cost-category"
import { BetterAuth } from "@/shared/auth/providers/better-auth.provider"
import { Config } from "@/shared/config/config.service"
import { generateToken } from "@/shared/utils/token"
import { createUser } from "./create-user"
import { seedEconomicsEvents } from "./economics-data"
import { seedParticipantNotifications } from "./notifications-data"
import { SEED_PHOTOS } from "./seed-photos"
import { seedSprintDemo } from "./sprint-demo-data"

export type SeedRoom = { name: string; capacity: number; gender: Gender | null }
export type SeedTerm = {
  name: string | null
  startsOn: string
  endsOn: string
  priceCzk: number
}
export type SeedApplicant = {
  firstName: string
  lastName: string
  birthDate: string
  gender: Gender
  email: string
  /** Indexes into the event's terms. */
  termIndexes: number[]
  userId?: string
  /** Same submission as the previous applicant: same arrival time and consent (siblings under one e-mail). */
  groupWithPrevious?: boolean
  phone?: string
  /** Names to room with (US-146); kept only in the terms where the applicant is confirmed. */
  roomWishes?: string[]
  /** The applicant asks for individual accommodation (US-38), with an optional note. */
  individualAccommodation?: { note?: string }
}

/** Payment recorded for an applicant: the whole amount due, half of it, a CZK amount, or 500 CZK over. */
export type SeedPayment = "full" | "half" | "over" | number

export const date = (isoDate: string): Date => new Date(`${isoDate}T00:00:00.000Z`)

const rooms = (gender: Gender, ...entries: [name: string, capacity: number][]): SeedRoom[] =>
  entries.map(([name, capacity]) => ({ name, capacity, gender }))

export const seedDatabase = async (
  prisma: PrismaService,
  config: Config,
  betterAuth: BetterAuth,
): Promise<void> => {
  // `pnpm dev` and every staging start run the seed, so never clobber a
  // database that already has data. Organizations only come from the seed in
  // sprint 1, so "has an organization" means "already seeded" — stray users
  // (e.g. from the old starter on staging) don't block the first seed.
  const existingOrganizations = await prisma.organization.count()
  if (existingOrganizations > 0) {
    console.log(
      `Database already has ${existingOrganizations} organization(s) — skipping seed. ` +
        "Run `pnpm backend db:reset` to wipe and start over.",
    )
    return
  }

  // Drop existing database data from all tables
  try {
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "organization", "session", "account", "verification", "user" RESTART IDENTITY CASCADE;',
    )
  } catch (error) {
    console.error("Error truncating tables:", error)
  }

  // Fixtures the integration and E2E tests stand on (NODE_ENV "test"): kept exactly as they are,
  // but left out of dev and staging, where only the demo data is seeded.
  const isTest = process.env.NODE_ENV === "test"
  const createTestEvent = (params: CreateEventParams): Promise<void> =>
    isTest ? createEvent(prisma, params) : Promise.resolve()

  console.log("Creating accounts")

  // Create a superadmin user. This should be delete in prod app.
  // Optional: staging may not define SUPERADMIN_* (its env is managed by the course).
  if (config.superadminEmail && config.superadminPassword) {
    await createUser(betterAuth, {
      email: config.superadminEmail,
      password: config.superadminPassword,
      name: "Admin (Delete in Prod)",
      accountType: "ADMIN",
    })
  }

  const organizerA = await createUser(betterAuth, {
    email: "organizator@example.com",
    password: "password1",
    name: "Olga Organizátorová",
    accountType: "ORGANIZER",
  })
  const organizerB = await createUser(betterAuth, {
    email: "organizator2@example.com",
    password: "password2",
    name: "Ondřej Horský",
    accountType: "ORGANIZER",
  })
  // Acts for both organizations — events are grouped by organizer (O02, US-10).
  const organizerBoth = await createUser(betterAuth, {
    email: "organizator3@example.com",
    password: "password3",
    name: "Oskar Obojí",
    accountType: "ORGANIZER",
  })
  const participant = await createUser(betterAuth, {
    email: "ucastnik@example.com",
    password: "password4",
    name: "Jana Nováková",
    accountType: "PARTICIPANT",
  })

  // A second participant with several terms to pay (US-41): one paid, one part-paid, one unpaid.
  const payingParticipant = isTest
    ? await createUser(betterAuth, {
        email: "ucastnik2@example.com",
        password: "password5",
        name: "Adam Dvořák",
        accountType: "PARTICIPANT",
      })
    : undefined

  console.log("Creating organizations and events")

  const summerCamp = await prisma.organization.create({
    data: { name: "Letní kemp z. s.", bankAccount: "2900123456/2010" },
  })
  const mountainClub = await prisma.organization.create({
    data: { name: "Horský spolek Sněžka", bankAccount: "123456789/0100" },
  })
  await prisma.organizationMember.createMany({
    data: [
      { organizationId: summerCamp.id, userId: organizerA.id },
      { organizationId: mountainClub.id, userId: organizerB.id },
      { organizationId: summerCamp.id, userId: organizerBoth.id },
      { organizationId: mountainClub.id, userId: organizerBoth.id },
    ],
  })

  await createTestEvent({
    organizationId: summerCamp.id,
    recordedById: organizerA.id,
    name: "Letní kemp 2027",
    description: "Dva týdny her, výletů a táboráků pro 15–26 let.",
    location: "Tábořiště Pod Lesem, Sázava",
    // Fixed so the demo link stays the same after `db:reset`. Real events get
    // a random token (generateToken).
    publicToken: "demo-letni-kemp-2027",
    contact: { email: "info@letni-kemp.example", phone: "+420 777 000 003" },
    terms: [
      {
        name: "1. týden",
        startsOn: "2027-07-04",
        endsOn: "2027-07-10",
        priceCzk: 4500,
      },
      {
        name: "2. týden",
        startsOn: "2027-07-11",
        endsOn: "2027-07-17",
        priceCzk: 4900,
      },
    ],
    rooms: [
      ...rooms("FEMALE", ["1", 5], ["2", 5], ["3", 4]),
      ...rooms("MALE", ["11", 5], ["12", 5]),
    ],
    applicants: [
      {
        firstName: "Jana",
        lastName: "Nováková",
        birthDate: "2005-03-14",
        gender: "FEMALE",
        email: "ucastnik@example.com",
        termIndexes: [0, 1],
        userId: participant.id,
      },
      {
        firstName: "Tomáš",
        lastName: "Dvořák",
        birthDate: "2004-11-02",
        gender: "MALE",
        email: "tomas.dvorak@example.com",
        termIndexes: [0],
      },
      {
        firstName: "Eliška",
        lastName: "Svobodová",
        birthDate: "2007-06-21",
        gender: "FEMALE",
        email: "eliska.svobodova@example.com",
        termIndexes: [1],
      },
      {
        firstName: "Matěj",
        lastName: "Černý",
        birthDate: "2006-01-30",
        gender: "MALE",
        email: "matej.cerny@example.com",
        termIndexes: [0, 1],
      },
      {
        firstName: "Klára",
        lastName: "Procházková",
        birthDate: "2003-09-09",
        gender: "FEMALE",
        email: "klara.prochazkova@example.com",
        termIndexes: [0],
      },
    ],
    // Payments by applicant index: full, partial, none…
    payments: { 0: "full", 1: 2000 },
  })

  await createTestEvent({
    organizationId: mountainClub.id,
    recordedById: organizerB.id,
    name: "Horský víkend 2027",
    description: "Prodloužený víkend na horách.",
    location: "Chata Sněžka, Pec pod Sněžkou",
    publicToken: "demo-horsky-vikend-2027",
    publicPage: {
      contactEmail: "horsky-klub@example.com",
      contactPhone: "+420 777 000 002",
      photoFileName: "horsky-vikend-2027.jpg",
      photo: "mountains",
    },
    terms: [
      {
        name: "Září",
        startsOn: "2027-09-24",
        endsOn: "2027-09-26",
        priceCzk: 1800,
      },
      {
        name: "Říjen",
        startsOn: "2027-10-01",
        endsOn: "2027-10-03",
        priceCzk: 1800,
      },
    ],
    // Deliberately tiny: the third woman becomes a waitlisted applicant.
    rooms: [...rooms("FEMALE", ["A", 2]), ...rooms("MALE", ["B", 2])],
    applicants: [
      {
        firstName: "Petra",
        lastName: "Malá",
        birthDate: "1998-04-04",
        gender: "FEMALE",
        email: "petra.mala@example.com",
        termIndexes: [0],
      },
      {
        firstName: "Lucie",
        lastName: "Veselá",
        birthDate: "1999-12-12",
        gender: "FEMALE",
        email: "lucie.vesela@example.com",
        termIndexes: [0, 1],
      },
      {
        firstName: "Hana",
        lastName: "Králová",
        birthDate: "2001-08-18",
        gender: "FEMALE",
        email: "hana.kralova@example.com",
        termIndexes: [0],
      },
      {
        firstName: "Jakub",
        lastName: "Novotný",
        birthDate: "2000-02-29",
        gender: "MALE",
        email: "jakub.novotny@example.com",
        termIndexes: [1],
      },
      // Second application under the participant account (US-54): the only
      // free women's beds are taken, so she is waitlisted in every term.
      {
        firstName: "Jana",
        lastName: "Nováková",
        birthDate: "2005-03-14",
        gender: "FEMALE",
        email: "ucastnik@example.com",
        termIndexes: [0],
        userId: participant.id,
      },
    ],
    payments: { 0: "full" },
  })

  // Third event for the participant account (US-54): confirmed, but only part
  // of it paid — something is still left to pay.
  await createTestEvent({
    organizationId: mountainClub.id,
    recordedById: organizerB.id,
    name: "Podzimní soustředění 2027",
    description: "Víkendové soustředění na horské chatě.",
    location: "Chata Sněžka, Pec pod Sněžkou",
    publicToken: "demo-podzimni-soustredeni-2027",
    contact: { email: "horsky-klub@example.com", phone: "+420 777 000 002" },
    terms: [{ name: "Listopad", startsOn: "2027-11-05", endsOn: "2027-11-07", priceCzk: 2400 }],
    rooms: [...rooms("FEMALE", ["A", 4]), ...rooms("MALE", ["B", 4])],
    applicants: [
      {
        firstName: "Petr",
        lastName: "Novák",
        birthDate: "2008-08-08",
        gender: "MALE",
        email: "ucastnik@example.com",
        termIndexes: [0],
        userId: participant.id,
      },
    ],
    payments: { 0: 1000 },
  })

  // Payment details of several terms (US-41): 6 900 CZK paid goes to the earliest terms first —
  // the first term is paid, the second part-paid, the third unpaid, so two terms carry a QR.
  await createTestEvent({
    organizationId: mountainClub.id,
    recordedById: organizerB.id,
    name: "Zimní kurz 2027",
    description: "Tři týdenní běžkařské kurzy na horské chatě.",
    location: "Chata Sněžka, Pec pod Sněžkou",
    publicToken: "demo-zimni-kurz-2027",
    contact: { email: "horsky-klub@example.com", phone: "+420 777 000 002" },
    terms: [
      { name: "První týden", startsOn: "2027-12-12", endsOn: "2027-12-19", priceCzk: 4900 },
      { name: "Druhý týden", startsOn: "2027-12-19", endsOn: "2027-12-26", priceCzk: 4900 },
      { name: "Třetí týden", startsOn: "2027-12-26", endsOn: "2028-01-02", priceCzk: 4900 },
    ],
    rooms: [...rooms("FEMALE", ["A", 4]), ...rooms("MALE", ["B", 4])],
    applicants: [
      {
        firstName: "Adam",
        lastName: "Dvořák",
        birthDate: "2008-03-21",
        gender: "MALE",
        email: "ucastnik2@example.com",
        termIndexes: [0, 1, 2],
        userId: payingParticipant?.id,
      },
    ],
    payments: { 0: 6900 },
  })

  // A term known by its dates only (US-119, D-053): the unnamed state is visible on staging.
  await createTestEvent({
    organizationId: mountainClub.id,
    recordedById: organizerB.id,
    name: "Jarní brigáda 2028",
    description: "Pracovní víkend na chatě.",
    location: "Chata Sněžka, Pec pod Sněžkou",
    publicToken: "demo-jarni-brigada-2028",
    terms: [{ name: null, startsOn: "2028-04-14", endsOn: "2028-04-16", priceCzk: 600 }],
    rooms: [...rooms("FEMALE", ["A", 4]), ...rooms("MALE", ["B", 4])],
    applicants: [],
    payments: {},
  })

  await seedSprintDemo(prisma, {
    organizationId: summerCamp.id,
    recordedById: organizerA.id,
    createEvent,
    includeTestFixtures: isTest,
  })

  // The only event in the manual evaluation mode (US-103): no applicants, so every application
  // that the E2E journey submits lands in the queue "To evaluate".
  await createTestEvent({
    organizationId: summerCamp.id,
    recordedById: organizerA.id,
    name: "Ruční vyhodnocení 2028",
    description: "Víkend, kde organizátor rozhoduje o každé přihlášce sám.",
    location: "Chata U Lesa, Rokytnice",
    publicToken: "demo-rucni-vyhodnoceni-2028",
    evaluationMode: "MANUAL",
    terms: [{ name: "Víkend", startsOn: "2028-05-12", endsOn: "2028-05-14", priceCzk: 1800 }],
    rooms: [...rooms("FEMALE", ["A", 4]), ...rooms("MALE", ["B", 4])],
    applicants: [],
    payments: {},
  })

  // The demo participant gets a real mailbox, so e-mails of the demo arrive somewhere a person can
  // open them. Everything stays under the one account (see CONTRIBUTING.md).
  // Not in tests: they sign in as ucastnik@example.com.
  if (!isTest) {
    const demoEmail = "togena.team1@gmail.com"
    await prisma.user.update({
      where: { id: participant.id },
      data: { email: demoEmail, name: "Karel Kamarádský" },
    })
    await prisma.application.updateMany({
      where: { userId: participant.id },
      data: { email: demoEmail },
    })
  }

  await seedEconomicsEvents(prisma, {
    organizationId: summerCamp.id,
    recordedById: organizerA.id,
    participantId: participant.id,
    createEvent,
  })

  // Made-up notifications of the test participant; the demo participant starts with a clean application.
  if (isTest) await seedParticipantNotifications(prisma, participant.id)
}

export type CreateEventParams = {
  organizationId: string
  recordedById: string
  name: string
  description: string
  location: string
  publicToken: string
  terms: SeedTerm[]
  /** The same rooms are created in every term of the event (rooms belong to a term, US-99). */
  rooms: SeedRoom[]
  /** Room mode of every term; defaults to GENDERED, SHARED rooms have no gender. */
  roomMode?: RoomMode
  /** Defaults to AUTOMATIC. */
  evaluationMode?: EvaluationMode
  applicants: SeedApplicant[]
  /** By applicant index. */
  payments: Record<number, SeedPayment>
  /** When the first application arrived and the gap between them; defaults to the last minutes before now. */
  arrival?: { first: Date; intervalMs: number }
  /** Contact shown to participants (US-121) without publishing the event; `publicPage` carries its own. */
  contact?: { email: string; phone: string }
  /** Public page content and catalog listing (US-122); without it the event stays unpublished. */
  publicPage?: SeedPublicPage
}

export type SeedPublicPage = {
  contactEmail: string
  contactPhone: string
  photoFileName: string
  photo: keyof typeof SEED_PHOTOS
}

export async function createEvent(
  prisma: Prisma.TransactionClient,
  params: CreateEventParams,
): Promise<void> {
  const { organizationId } = params

  const event = await prisma.event.create({
    data: {
      organizationId,
      name: params.name,
      description: params.description,
      location: params.location,
      publicToken: params.publicToken,
      registrationLaunchedAt: params.terms.length && params.rooms.length ? new Date() : null,
      evaluationMode: params.evaluationMode,
      costCategories: { create: defaultCostCategories(organizationId) },
      ...(params.contact && {
        contactEmail: params.contact.email,
        contactPhone: params.contact.phone,
      }),
      ...(params.publicPage && {
        contactEmail: params.publicPage.contactEmail,
        contactPhone: params.publicPage.contactPhone,
        publishedInCatalog: true,
        photo: {
          create: {
            fileName: params.publicPage.photoFileName,
            contentType: "image/jpeg",
            data: new Uint8Array(SEED_PHOTOS[params.publicPage.photo]),
          },
        },
      }),
    },
  })

  const terms: Term[] = []
  for (const [index, term] of params.terms.entries()) {
    terms.push(
      await prisma.term.create({
        data: {
          organizationId,
          eventId: event.id,
          number: index + 1,
          name: term.name,
          startsOn: date(term.startsOn),
          endsOn: date(term.endsOn),
          priceCzk: term.priceCzk,
          roomMode: params.roomMode,
        },
      }),
    )
  }

  for (const term of terms) {
    await prisma.room.createMany({
      data: params.rooms.map((room) => ({ ...room, organizationId, termId: term.id })),
    })
  }

  // Evaluate the sample applications with the real domain rules, in arrival
  // order, so the seeded statuses are exactly what the app would produce.
  const confirmed = new Map<string, Gender[]>(terms.map((term) => [term.id, []]))
  const firstArrival =
    params.arrival?.first.getTime() ?? Date.now() - params.applicants.length * 60_000
  const intervalMs = params.arrival?.intervalMs ?? 60_000
  let submittedAt = new Date(firstArrival)

  for (const [index, applicant] of params.applicants.entries()) {
    const selected = applicant.termIndexes.map((termIndex) => terms[termIndex])
    const evaluated = evaluateApplication(
      applicant.gender,
      selected.map((term) => ({
        termId: term.id,
        priceCzk: term.priceCzk,
        freePlaces: computeAvailablePlaces(
          params.rooms.map((room) => ({ ...room, extraBeds: 0 })),
          confirmed.get(term.id)!,
        ),
      })),
      params.evaluationMode ?? "AUTOMATIC",
    )
    for (const term of evaluated) {
      if (term.status === "CONFIRMED") confirmed.get(term.termId)!.push(applicant.gender)
    }

    if (!applicant.groupWithPrevious) submittedAt = new Date(firstArrival + index * intervalMs)
    const application = await prisma.application.create({
      data: {
        organizationId,
        eventId: event.id,
        userId: applicant.userId,
        accessToken: generateToken(),
        firstName: applicant.firstName,
        lastName: applicant.lastName,
        birthDate: date(applicant.birthDate),
        gender: applicant.gender,
        email: applicant.email,
        phone: applicant.phone,
        ...(applicant.individualAccommodation && {
          individualAccommodation: true,
          accommodationRequest: applicant.individualAccommodation.note,
        }),
        consentAt: submittedAt,
        locale: "cs",
        submittedAt,
        terms: {
          create: evaluated.map((term) => ({
            organizationId,
            termId: term.termId,
            status: term.status,
            priceCzk: term.priceCzk,
            evaluatedAt: submittedAt,
            roomWishes: term.status === "CONFIRMED" ? (applicant.roomWishes ?? []) : [],
          })),
        },
      },
      include: { terms: { include: { term: true } } },
    })

    const payment = params.payments[index]
    const amountDue = computeAmountDue(evaluated)
    // Nothing to pay when the applicant is waitlisted everywhere.
    if (payment !== undefined && amountDue > 0) {
      // One receipt, split over the terms the way a summary payment is (US-137).
      const receiptId = randomUUID()
      const rows = allocatePayment(
        paymentAmount(payment, amountDue),
        application.terms.map((applicationTerm) => ({
          applicationTermId: applicationTerm.id,
          status: applicationTerm.status,
          startsOn: applicationTerm.term.startsOn,
          termNumber: applicationTerm.term.number,
          owedCzk: computeTermDue(applicationTerm),
        })),
      )
      await prisma.payment.createMany({
        data: rows.map((row) => ({
          organizationId,
          applicationTermId: row.applicationTermId,
          receiptId,
          amountCzk: row.amountCzk,
          recordedById: params.recordedById,
        })),
      })
    }
  }
}

function paymentAmount(payment: SeedPayment, amountDue: number): number {
  if (payment === "full") return amountDue
  if (payment === "half") return Math.round(amountDue / 2 / 100) * 100
  if (payment === "over") return amountDue + 500
  return payment
}
