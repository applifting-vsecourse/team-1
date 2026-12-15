import { PrismaService } from "@/core/prisma/prisma.service"
import type { Gender } from "@/generated/prisma/client"
import { BetterAuth } from "@/shared/auth/providers/better-auth.provider"
import { Config } from "@/shared/config/config.service"
import { createUser } from "./create-user"
import { createEvent, date, type SeedApplicant } from "./seed-database"

// Minimal data for the status demo video: one empty event (modules, the free event) and one
// running event (fee, reminders, economics). A step of its own like the stress data, because
// `seedDatabase` skips a database that already has an organization, which staging does. Only
// where `STRESS_DATA_ENABLED` is on (staging, `pnpm seed:stress`), never under `NODE_ENV=test`.
// Sends no e-mails. Safe to repeat: it only adds, and skips once its organization exists.
const ORGANIZATION_NAME = "Spolek Sluníčko"

type Person = Omit<SeedApplicant, "termIndexes" | "email" | "phone">
const F: Gender = "FEMALE"
const M: Gender = "MALE"
const raw: Person[] = [
  { firstName: "Anna", lastName: "Veselá", gender: F, birthDate: "2009-03-14" },
  { firstName: "Tomáš", lastName: "Král", gender: M, birthDate: "2008-11-02" },
  { firstName: "Eliška", lastName: "Procházková", gender: F, birthDate: "2010-06-21" },
  { firstName: "Matěj", lastName: "Černý", gender: M, birthDate: "2009-01-30" },
  { firstName: "Klára", lastName: "Dvořáková", gender: F, birthDate: "2008-09-09" },
  { firstName: "Jakub", lastName: "Horák", gender: M, birthDate: "2010-04-17" },
  { firstName: "Barbora", lastName: "Němcová", gender: F, birthDate: "2009-12-05" },
  { firstName: "Ondřej", lastName: "Marek", gender: M, birthDate: "2008-07-23" },
  { firstName: "Tereza", lastName: "Sedláčková", gender: F, birthDate: "2010-02-11" },
  { firstName: "Filip", lastName: "Urban", gender: M, birthDate: "2009-08-29" },
  { firstName: "Natálie", lastName: "Benešová", gender: F, birthDate: "2008-05-06" },
  { firstName: "David", lastName: "Kolář", gender: M, birthDate: "2010-10-19" },
  { firstName: "Lucie", lastName: "Pospíšilová", gender: F, birthDate: "2009-07-01" },
  { firstName: "Vojtěch", lastName: "Fiala", gender: M, birthDate: "2008-12-24" },
]
const people: SeedApplicant[] = raw.map((person, i) => ({
  ...person,
  email: `prihlasovatel${i + 1}@example.com`,
  phone: `+420 777 100 ${String(100 + i)}`,
  termIndexes: [],
}))

// First 8 apply to both terms (counted once in the fee), then 4 to the first and 2 to the second.
const termsOf = (i: number): number[] => (i < 8 ? [0, 1] : i < 12 ? [0] : [1])

export async function seedDemoVideoData(
  prisma: PrismaService,
  config: Pick<Config, "nodeEnv" | "stressDataEnabled" | "superadminEmail" | "superadminPassword">,
  betterAuth: BetterAuth,
): Promise<void> {
  if (config.nodeEnv === "test" || !config.stressDataEnabled) return
  if (await prisma.organization.findFirst({ where: { name: ORGANIZATION_NAME } })) {
    console.log("Demo video data already present — skipping.")
    return
  }

  console.log("Creating demo video data")
  // Staging has no superadmin; like the other demo accounts, this one has a fixed password
  // (logging a generated one is flagged as clear-text logging of a secret).
  const adminEmail = config.superadminEmail ?? "demo-admin@example.com"
  if (!(await prisma.user.findUnique({ where: { email: adminEmail } }))) {
    const password = config.superadminPassword ?? "password-demo-admin"
    await createUser(betterAuth, {
      email: adminEmail,
      password,
      name: "Správce platformy",
      accountType: "ADMIN",
    })
    console.log(`Demo admin created: ${adminEmail}`)
  }
  const organizer = await createUser(betterAuth, {
    email: "demo@example.com",
    password: "password-demo",
    name: "Olga Demová",
    accountType: "ORGANIZER",
  })
  const organization = await prisma.organization.create({
    data: { name: ORGANIZATION_NAME, bankAccount: "2900123456/2010" },
  })
  await prisma.organizationMember.create({
    data: { organizationId: organization.id, userId: organizer.id },
  })
  const common = { organizationId: organization.id, recordedById: organizer.id }

  // The older event: free (the first of the organization), no application yet, so the organizer
  // can switch a module off on it.
  await createEvent(prisma, {
    ...common,
    name: "Podzimní soustředění 2027",
    description: "Víkend pro oddíl, přihlášky se teprve otevřou.",
    location: "Chata Pod Lesem, Sázava",
    publicToken: "demo-video-zdarma",
    contact: { email: "slunicko@example.com", phone: "+420 777 000 301" },
    terms: [{ name: "Víkend", startsOn: "2027-10-08", endsOn: "2027-10-10", priceCzk: 1800 }],
    rooms: [
      { name: "D1", capacity: 4, gender: "FEMALE" },
      { name: "H1", capacity: 4, gender: "MALE" },
    ],
    applicants: [],
    payments: {},
  })

  // The paid event. Applications arrived a month ago, so the 10-day payment period is over:
  // everyone with a debt is overdue and waits for a reminder. Debt 37 200 CZK of 103 000 CZK.
  await createEvent(prisma, {
    ...common,
    name: "Letní tábor 2027",
    description: "Dva týdenní turnusy plné her, výletů a táboráků.",
    location: "Tábořiště U Rybníka, Sázava",
    publicToken: "demo-video-tabor",
    contact: { email: "slunicko@example.com", phone: "+420 777 000 302" },
    terms: [
      { name: "1. týden", startsOn: "2027-07-04", endsOn: "2027-07-10", priceCzk: 4500 },
      { name: "2. týden", startsOn: "2027-07-11", endsOn: "2027-07-17", priceCzk: 4900 },
    ],
    rooms: [
      ...["D1", "D2", "D3"].map((name) => ({ name, capacity: 4, gender: "FEMALE" as const })),
      ...["H1", "H2", "H3"].map((name) => ({ name, capacity: 4, gender: "MALE" as const })),
    ],
    applicants: people.map((person, i) => ({ ...person, termIndexes: termsOf(i) })),
    // Full: 0–4, 10, 12. Half: 5, 6. Nothing: 7, 8, 9, 11, 13.
    payments: {
      0: "full",
      1: "full",
      2: "full",
      3: "full",
      4: "full",
      5: "half",
      6: "half",
      10: "full",
      12: "full",
    },
    arrival: { first: new Date(Date.now() - 30 * 86_400_000), intervalMs: 3_600_000 },
  })

  const camp = await prisma.event.findUniqueOrThrow({ where: { publicToken: "demo-video-tabor" } })
  const categories = await prisma.costCategory.findMany({ where: { eventId: camp.id } })
  const category = (key: string): string => categories.find((c) => c.defaultKey === key)!.id

  const costs = [
    {
      key: "VENUE",
      name: "Pronájem tábořiště",
      amount: 55_000,
      expenses: [[30_000, "2026-11-20", "Záloha na tábořiště"]],
    },
    {
      key: "TRANSPORT",
      name: "Autobus tam a zpět",
      amount: 10_000,
      expenses: [[5_000, "2026-12-01", "Záloha na autobus"]],
    },
    {
      key: "FOOD",
      name: "Strava a pitný režim",
      amount: 750,
      calculation: "PER_PARTICIPANT" as const,
    },
    { key: "STAFF", name: "Vedoucí a zdravotník", amount: 16_000 },
    {
      key: "MATERIALS_AND_PROGRAMME",
      name: "Materiál na dílny a hry",
      amount: 150,
      calculation: "PER_COUNT" as const,
      quantity: 40,
    },
    { key: "OTHER", name: "Pojištění akce", amount: 3_000 },
  ]
  for (const cost of costs) {
    const item = await prisma.costItem.create({
      data: {
        organizationId: organization.id,
        eventId: camp.id,
        categoryId: category(cost.key),
        name: cost.name,
        amount: cost.amount,
        calculation: cost.calculation,
        quantity: cost.quantity,
      },
    })
    for (const [amount, day, description] of cost.expenses ?? []) {
      await prisma.expense.create({
        data: {
          organizationId: organization.id,
          eventId: camp.id,
          costItemId: item.id,
          amount: amount as number,
          date: date(day as string),
          description: description as string,
        },
      })
    }
  }

  await prisma.incomeItem.createMany({
    data: [
      {
        organizationId: organization.id,
        eventId: camp.id,
        name: "Dotace obce",
        amount: 12_000,
        date: date("2026-12-05"),
      },
      {
        organizationId: organization.id,
        eventId: camp.id,
        name: "Sponzorský dar",
        amount: 6_000,
        date: date("2026-12-10"),
      },
    ],
  })
  console.log("Demo video data created: demo@example.com / password-demo")
}
