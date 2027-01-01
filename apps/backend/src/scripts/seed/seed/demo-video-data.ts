import { readFileSync } from "node:fs"
import { PrismaService } from "@/core/prisma/prisma.service"
import { Transaction } from "@/core/prisma/unit-of-work"
import { pricePerParticipantCzk } from "@/modules/applications/domain/event-fee"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { toInvoiceCustomer } from "@/modules/events/domain/billing-details"
import { invoiceAmounts, invoiceDueOn, invoiceNumber } from "@/modules/events/domain/event-billing"
import { EventBillingRepository } from "@/modules/events/repositories/event-billing.repository"
import { EventsRepository } from "@/modules/events/repositories/events.repository"
import { fontPath } from "@/modules/events/services/invoice-pdf.service"
import { canInviteAccount } from "@/modules/organizers/domain/invitation"
import { OrganizersRepository } from "@/modules/organizers/repositories/organizers.repository"
import { hashInvitationToken } from "@/modules/organizers/services/organizers.service"
import { DemoSeedRepository } from "@/scripts/seed/repositories/demo-seed.repository"
import { SeedUser } from "@/scripts/seed/repositories/seed-account.repository"
import { AccountType } from "@/shared/auth/domain/identity"
import { BetterAuth } from "@/shared/auth/providers/better-auth.provider"
import { Config } from "@/shared/config/config.service"
import { Gender } from "@/shared/domain/gender"
import PDFDocument from "pdfkit"
import { date, type CreateEventParams, type SeedApplicant, type SeedRoom } from "./seed-database"
import { ensureUser } from "./stress-data"
import { CampDocuments, fillSummerCamp } from "./summer-camp"

// Data for the product owner's own walk through the sprint: platform fee and its settlement,
// locked modules, several organizers, the organizing team and documents from participants. A step
// of its own like the stress data, because `seedDatabase` skips a database that already has an
// organization, which staging does. Only where `STRESS_DATA_ENABLED` is on (staging,
// `pnpm seed:stress`), never under `NODE_ENV=test`. Sends no e-mails.
/** Fixed, because a name is not unique: it marks the data as present and the reset deletes by it. */
const ORGANIZATION_ID = "demo-tabory-modrin"
const ORGANIZATION_NAME = "Tábory Modřín"
const PASSWORD = "heslo-demo-1"
const INVITED_EMAIL = "lucie.mala@example.com"
const INVITATION_TOKEN = "demo-pozvanka-lucie"
const DAY_MS = 86_400_000

/**
 * The events of the earlier demo („Spolek Sluníčko“), replaced by this one. Only the events go: every
 * account and its organization stay, so the team can keep signing in.
 */
const REPLACED_EVENT_TOKENS = ["demo-video-zdarma", "demo-video-tabor"]

const WOMEN = ["Adéla", "Barbora", "Dominika", "Ema", "Gabriela", "Hana", "Ivana", "Julie"]
const MEN = ["Adam", "Daniel", "Filip", "Jakub", "Lukáš", "Marek", "Ondřej", "Vojtěch"]
const SURNAMES: [man: string, woman: string][] = [
  ["Novák", "Nováková"],
  ["Svoboda", "Svobodová"],
  ["Procházka", "Procházková"],
  ["Kučera", "Kučerová"],
  ["Veselý", "Veselá"],
  ["Horák", "Horáková"],
  ["Němec", "Němcová"],
]

/** Women and men in turn; 8 names and 7 surnames give 56 different people per gender. */
const people = (count: number): SeedApplicant[] =>
  Array.from({ length: count }, (_, i) => {
    const isWoman = i % 2 === 0
    const order = i >> 1
    const surname = SURNAMES[order % SURNAMES.length]!
    return {
      firstName: (isWoman ? WOMEN : MEN)[order % 8]!,
      lastName: surname[isWoman ? 1 : 0],
      gender: isWoman ? "FEMALE" : "MALE",
      birthDate: `${2009 + (i % 6)}-0${1 + (i % 9)}-1${i % 9}`,
      email: `prihlasovatel${i + 1}@example.com`,
      phone: `+420 777 100 ${100 + i}`,
      termIndexes: [0],
    }
  })

const cabins = (perGender: number): SeedRoom[] =>
  (["FEMALE", "MALE"] as const).flatMap((gender, g) =>
    Array.from({ length: perGender }, (_, i) => ({
      name: `Chatka ${g * perGender + i + 1}`,
      capacity: 4,
      gender,
    })),
  )

export async function seedDemoVideoData(
  prisma: PrismaService,
  config: Pick<Config, "nodeEnv" | "stressDataEnabled" | "superadminEmail" | "superadminPassword">,
  betterAuth: BetterAuth,
): Promise<void> {
  if (config.nodeEnv === "test" || !config.stressDataEnabled) return
  const demo = new DemoSeedRepository(prisma)
  if (await demo.organizationExists(ORGANIZATION_ID)) {
    console.log("Demo data already present — skipping.")
    return
  }

  console.log("Creating demo data")
  // Before anything is deleted: an account of another type or without a password stops the step.
  const account = (
    email: string,
    name: string,
    accountType: AccountType,
    password = PASSWORD,
  ): Promise<SeedUser> => ensureUser(prisma, betterAuth, { email, name, accountType, password })

  // Staging has no superadmin; the fee is settled by a platform admin.
  await account(
    config.superadminEmail ?? "demo-admin@example.com",
    "Správce platformy",
    "ADMIN",
    config.superadminPassword ?? "password-demo-admin",
  )
  const users = {
    jana: await account("jana.horakova@example.com", "Jana Horáková", "ORGANIZER"),
    tomas: await account("tomas.ruzicka@example.com", "Tomáš Růžička", "ORGANIZER"),
    petra: await account("petra.dvorakova@example.com", "Petra Dvořáková", "PARTICIPANT"),
  }
  const documents = {
    form: await pdf("Potvrzení o bezinfekčnosti", FORM_LINES),
    consent: await pdf("Souhlas zákonného zástupce", FORM_LINES),
    filled: await pdf("Potvrzení o bezinfekčnosti", [
      "Dítě nejeví známky infekčního onemocnění a nebylo v kontaktu s nakaženou osobou.",
      "V Sázavě",
      "Petra Dvořáková, zákonný zástupce",
    ]),
  }

  const repositories = {
    demo,
    billing: new EventBillingRepository(prisma),
    events: new EventsRepository(prisma),
  }
  // All or nothing: the old data goes only together with the new data arriving.
  await demo.run(async (tx) => {
    await removePreviousDemo(demo, tx)
    await createDemo(tx, repositories, users, documents)
    await seedDemoInvitation(new OrganizersRepository(prisma), tx, users.jana.id)
  })
  console.log("Demo data created (accounts in CONTRIBUTING.md).")
}

export async function removePreviousDemo(demo: DemoSeedRepository, tx: Transaction): Promise<void> {
  // The earlier seed generated the organization ID. Its name alone can match unrelated data.
  const ids = await demo.findOrganizationIds(tx, "Spolek Sluníčko", "demo@example.com")
  if (ids.length === 1) await demo.deleteEvents(tx, ids[0]!, REPLACED_EVENT_TOKENS)
}

export async function seedDemoInvitation(
  organizers: OrganizersRepository,
  tx: Transaction,
  invitedById: string,
): Promise<void> {
  // Resetting the demo removes the membership but keeps the organizer's account.
  const account = await organizers.invitationAccount(INVITED_EMAIL, tx)
  if (!canInviteAccount(account)) return
  await organizers.createInvitation(tx, {
    organizationId: ORGANIZATION_ID,
    email: INVITED_EMAIL,
    tokenHash: hashInvitationToken(INVITATION_TOKEN),
    invitedById,
  })
}

type Users = { jana: SeedUser; tomas: SeedUser; petra: SeedUser }
type DemoRepositories = {
  demo: DemoSeedRepository
  billing: EventBillingRepository
  events: EventsRepository
}

async function createDemo(
  tx: Transaction,
  { demo, billing, events }: DemoRepositories,
  { jana, tomas, petra }: Users,
  documents: CampDocuments,
): Promise<void> {
  const details = {
    name: "Tábory Modřín z. s.",
    ico: "12345679",
    dic: null,
    street: "Lesní 12",
    postalCode: "285 06",
    city: "Sázava",
  }
  const organizationId = ORGANIZATION_ID
  await demo.createOrganization(tx, {
    id: organizationId,
    name: ORGANIZATION_NAME,
    bankAccount: "2900123456/2010",
    contactEmail: "info@taborymodrin.example.com",
    billing: details,
    memberIds: [jana.id, tomas.id],
  })

  const event = (
    params: Pick<
      CreateEventParams,
      "name" | "location" | "publicToken" | "rooms" | "applicants"
    > & {
      term: CreateEventParams["terms"][number]
      /** The first so many applicants have paid everything. */
      paidCount: number
      firstArrival: Date
    },
  ): Promise<string> =>
    demo.createCompletedEvent(tx, {
      ...params,
      organizationId,
      recordedById: jana.id,
      description: "Program v přírodě, hry a výlety s prověřenými vedoucími.",
      contact: { email: "info@taborymodrin.example.com", phone: "+420 777 000 301" },
      terms: [params.term],
      payments: Object.fromEntries(
        Array.from({ length: params.paidCount }, (_, i) => [i, "full" as const]),
      ),
      arrival: { first: params.firstArrival, intervalMs: 3_600_000 },
    })
  const pastEvent = (
    name: string,
    publicToken: string,
    startsOn: string,
    endsOn: string,
    count: number,
  ): Promise<string> =>
    event({
      name,
      publicToken,
      location: "Chata Pod Lesem, Sázava",
      term: { name: "Pobyt", startsOn, endsOn, priceCzk: 2400 },
      rooms: cabins(4),
      applicants: people(count),
      paidCount: count,
      firstArrival: new Date(date(startsOn).getTime() - 40 * DAY_MS),
    })

  // The oldest event of the organization is the free one, so the order matters.
  await pastEvent("Podzimní víkend 2026", "demo-podzimni-vikend", "2026-11-13", "2026-11-15", 12)
  const billedId = await pastEvent(
    "Mikulášský víkend 2026",
    "demo-mikulassky-vikend",
    "2026-12-04",
    "2026-12-06",
    18,
  )
  await pastEvent("Zimní tábor 2026", "demo-zimni-tabor", "2026-12-26", "2026-12-30", 24)
  await bill(tx, billing, billedId, 18, toInvoiceCustomer(details))

  const springId = await event({
    name: "Jarní prázdniny 2027",
    publicToken: "demo-jarni-prazdniny",
    location: "Penzion U Potoka, Jizerské hory",
    term: { name: "Jarní týden", startsOn: "2027-03-06", endsOn: "2027-03-12", priceCzk: 3900 },
    rooms: cabins(3),
    applicants: people(20),
    paidCount: 15,
    firstArrival: new Date(Date.now() - 5 * DAY_MS),
  })
  await events.saveModules(tx, springId, {
    payments: true,
    documentsLogistics: false,
    economics: false,
  })

  const child = (firstName: string, lastName: string, gender: Gender): SeedApplicant => ({
    firstName,
    lastName,
    gender,
    birthDate: "2014-05-18",
    email: petra.email,
    phone: "+420 777 100 300",
    termIndexes: [0],
    userId: petra.id,
  })
  const crowd = people(22)
  crowd[0]!.individualAccommodation = { note: "Potřebuje klidný pokoj, v noci užívá léky." }
  const summerId = await event({
    name: "Letní tábor 2027",
    publicToken: "demo-letni-tabor",
    location: "Tábořiště U Rybníka, Sázava",
    term: { name: "1. týden", startsOn: "2027-07-04", endsOn: "2027-07-10", priceCzk: 4500 },
    rooms: [
      ...cabins(4),
      { name: "Srub ženy", capacity: 3, gender: "FEMALE" },
      { name: "Srub muži", capacity: 3, gender: "MALE" },
    ],
    applicants: [
      ...crowd,
      child("Anežka", "Dvořáková", "FEMALE"),
      { ...child("Matyáš", "Dvořák", "MALE"), groupWithPrevious: true },
      { ...child("Eliška", "Dvořáková", "FEMALE"), groupWithPrevious: true },
    ],
    paidCount: 16,
    firstArrival: new Date(Date.now() - 5 * DAY_MS),
  })
  await fillSummerCamp(tx, { organizationId, eventId: summerId, jana, tomas, documents })
}

/** The invoice of an ended event, as `EventBillingService.markBilled` writes it. */
async function bill(
  tx: Transaction,
  billing: EventBillingRepository,
  eventId: string,
  participants: number,
  customer: ReturnType<typeof toInvoiceCustomer>,
): Promise<void> {
  const now = new Date()
  const today = todayInPrague(now)
  const year = today.getUTCFullYear()
  const price = pricePerParticipantCzk({
    payments: true,
    documentsLogistics: true,
    economics: true,
  })
  await billing.markBilled(tx, eventId, {
    billedAt: now,
    dueOn: invoiceDueOn(today),
    invoiceNumber: invoiceNumber(year, await billing.nextInvoiceSequence(tx, year)),
    participants,
    pricePerParticipantCzk: price,
    amounts: invoiceAmounts(participants * price),
    customer,
  })
}

const FORM_LINES = [
  "Jméno a příjmení: ______________________________",
  "Datum narození: ______________________________",
  "Podpis zákonného zástupce: ______________________________",
]

function pdf(title: string, lines: string[]): Promise<Uint8Array<ArrayBuffer>> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 })
    const chunks: Buffer[] = []
    doc.on("data", (chunk: Buffer) => chunks.push(chunk))
    doc.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks))))
    doc.on("error", reject)
    doc.registerFont("regular", readFileSync(fontPath("DejaVuSans.ttf")))
    doc.font("regular").fontSize(20).text(title)
    doc.fontSize(11).moveDown().text("Letní tábor 2027 · Tábory Modřín z. s.")
    for (const line of lines) doc.moveDown().text(line)
    doc.end()
  })
}
