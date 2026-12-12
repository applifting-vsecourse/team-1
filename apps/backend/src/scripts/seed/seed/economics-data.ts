import { PrismaService } from "@/core/prisma/prisma.service"
import { CostCalculation, CostCategoryKey, Gender } from "@/generated/prisma/client"
import {
  date,
  type CreateEventParams,
  type SeedApplicant,
  type SeedPayment,
  type SeedRoom,
} from "./seed-database"

// Events for presenting the economics (A–E, one scenario each) under the one organizer account.
// Skipped when NODE_ENV is "test", so the tests keep their exact data. C also carries the data for
// the transport, kitchen, program, board and export demos, so everything can be shown on one event.

type CreateEvent = (prisma: PrismaService, params: CreateEventParams) => Promise<void>

const FEMALE: [string, string][] = [
  ["Aneta", "Akrobatová"],
  ["Bohdana", "Bublinková"],
  ["Cecílie", "Cukrová"],
  ["Dana", "Dlužná"],
  ["Evženie", "Ešusová"],
  ["Filoména", "Fialová"],
  ["Gábina", "Gulášová"],
  ["Hedvika", "Hvězdná"],
  ["Ivana", "Ježková"],
  ["Jarmila", "Jahodová"],
  ["Kamila", "Kempová"],
  ["Lenka", "Lampionová"],
  ["Markéta", "Mýdlová"],
  ["Nikola", "Nezbedná"],
  ["Olga", "Oříšková"],
  ["Pavlína", "Pochodňová"],
  ["Radka", "Rybníčková"],
  ["Sabina", "Sluníčková"],
  ["Tereza", "Táborová"],
  ["Ulrika", "Utěšená"],
  ["Vanda", "Veselá"],
  ["Xenie", "Xylofonová"],
  ["Yveta", "Yetiová"],
  ["Zdena", "Zmrzlinová"],
  ["Adéla", "Autobusová"],
  ["Berta", "Bobříková"],
  ["Cyrila", "Cedulková"],
  ["Dominika", "Dobrodružná"],
  ["Emílie", "Ekonomová"],
  ["Františka", "Fotbalová"],
]
const MALE: [string, string][] = [
  ["Adam", "Akrobat"],
  ["Bořek", "Bramborák"],
  ["Cyril", "Cukrář"],
  ["Dušan", "Dlužník"],
  ["Emil", "Ešus"],
  ["Filip", "Fotbálek"],
  ["Gustav", "Guláš"],
  ["Hynek", "Hvězdář"],
  ["Ivo", "Ježek"],
  ["Jarda", "Jahoda"],
  ["Karel", "Kempař"],
  ["Lubomír", "Lampión"],
  ["Matěj", "Mýdlo"],
  ["Norbert", "Nezbeda"],
  ["Ondra", "Oříšek"],
  ["Patrik", "Pochodeň"],
  ["Radim", "Rybník"],
  ["Stanislav", "Sluníčko"],
  ["Tadeáš", "Táborník"],
  ["Urban", "Utěšitel"],
  ["Vojta", "Veselý"],
  ["Xaver", "Xylofon"],
  ["Zdeněk", "Zmrzlinář"],
  ["Alois", "Autobus"],
  ["Benedikt", "Bobřík"],
  ["Čeněk", "Cedulka"],
  ["Dalibor", "Dobrodruh"],
  ["Evžen", "Ekonom"],
  ["Ferdinand", "Fotr"],
  ["František", "Fotbal"],
]

const fold = (text: string): string => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()

/** Alternating women and men; the same pool slot is always the same person (same e-mail, phone, birthday). */
const people = (count: number, offset: number): SeedApplicant[] =>
  Array.from({ length: count }, (_, i) => {
    const female = i % 2 === 0
    const slot = (offset + (i >> 1)) % 30
    const [firstName, lastName] = (female ? FEMALE : MALE)[slot]
    const id = slot * 2 + (female ? 0 : 1)
    const gender: Gender = female ? "FEMALE" : "MALE"
    const month = String(1 + ((id * 7) % 12)).padStart(2, "0")
    const day = String(1 + ((id * 11) % 28)).padStart(2, "0")
    return {
      firstName,
      lastName,
      gender,
      birthDate: `${2011 + ((id * 5) % 6)}-${month}-${day}`,
      email: `${fold(firstName)}.${fold(lastName)}@example.com`,
      phone: `+420 ${720 + ((id * 7) % 80)} ${100 + ((id * 131) % 900)} ${100 + ((id * 313) % 900)}`,
      termIndexes: [],
    }
  })

/** Beds per gender, the same rooms in every term. */
const rooms = (count: number, capacity: number): SeedRoom[] =>
  (["FEMALE", "MALE"] as const).flatMap((gender) =>
    Array.from({ length: count }, (_, i) => ({
      name: `${gender === "FEMALE" ? "D" : "H"}${i + 1}`,
      capacity,
      gender,
    })),
  )

type CostLine = {
  /** A default category, or the name of the event's own one. */
  category: CostCategoryKey | (string & {})
  name: string
  calculation?: CostCalculation
  amount: number
  quantity?: number
  /** [amount, date, description]; when the item is closed, only these count. */
  expenses?: [number, string, string][]
  closedOn?: string
}

/** Planned costs of the five scenarios; the same items, scaled to the size of the event. */
const planCosts = (scale: "summer" | "weekend"): CostLine[] =>
  scale === "summer"
    ? [
        { category: "VENUE", name: "Pronájem chaty", amount: 62_000 },
        { category: "TRANSPORT", name: "Autobus tam a zpět", amount: 18_000 },
        {
          category: "FOOD",
          name: "Strava a pitný režim",
          calculation: "PER_PARTICIPANT",
          amount: 750,
        },
        { category: "STAFF", name: "Vedoucí a zdravotník", amount: 28_000 },
        {
          category: "MATERIALS_AND_PROGRAMME",
          name: "Materiál na dílny a hry",
          calculation: "PER_COUNT",
          amount: 150,
          quantity: 40,
        },
        { category: "OTHER", name: "Pojištění akce", amount: 4_000 },
      ]
    : [
        { category: "VENUE", name: "Pronájem chaty", amount: 48_000 },
        { category: "TRANSPORT", name: "Autobus tam a zpět", amount: 12_000 },
        {
          category: "FOOD",
          name: "Strava a pitný režim",
          calculation: "PER_PARTICIPANT",
          amount: 650,
        },
        { category: "STAFF", name: "Vedoucí a zdravotník", amount: 18_000 },
        {
          category: "MATERIALS_AND_PROGRAMME",
          name: "Materiál na dílny a hry",
          calculation: "PER_COUNT",
          amount: 120,
          quantity: 30,
        },
        { category: "OTHER", name: "Pojištění akce", amount: 3_000 },
      ]

export async function seedEconomicsEvents(
  prisma: PrismaService,
  context: {
    organizationId: string
    recordedById: string
    participantId: string
    createEvent: CreateEvent
  },
): Promise<void> {
  if (process.env.NODE_ENV === "test") return

  const { organizationId, recordedById, participantId, createEvent } = context
  const common = { organizationId, recordedById }
  console.log("Creating economics events")

  const terms = (
    first: [string, string, number],
    second: [string, string, number],
  ): CreateEventParams["terms"] =>
    [first, second].map(([startsOn, endsOn, priceCzk], i) => ({
      name: `${i + 1}. týden`,
      startsOn,
      endsOn,
      priceCzk,
    }))
  const split = (apps: SeedApplicant[], termIndexes: number[][]): SeedApplicant[] =>
    apps.map((app, i) => ({ ...app, termIndexes: termIndexes[i] }))
  const range = (from: number, to: number): number[] =>
    Array.from({ length: to - from }, (_, i) => from + i)

  // --- A: planning before applications open: costs planned, nothing paid, nobody applied ----
  await createEvent(prisma, {
    ...common,
    name: "A – Plánování nákladů a ceny před otevřením přihlášek",
    description: "Připravovaná akce: náklady jsou naplánované, přihlášky se ještě neotevřely.",
    location: "Chata Pod Hájem, Sázava",
    publicToken: "ekonomika-a-prazdny-stav",
    contact: { email: "kemp@example.com", phone: "+420 777 000 201" },
    terms: terms(["2027-08-01", "2027-08-07", 3_800], ["2027-08-08", "2027-08-14", 4_200]),
    rooms: rooms(4, 4),
    applicants: [],
    payments: {},
  })
  await prisma.event.update({
    where: { publicToken: "ekonomika-a-prazdny-stav" },
    data: { evaluationModePending: true },
  })
  // A category of the organizer's own, placed before "Other", which stays last.
  const { id: eventId } = await prisma.event.findUniqueOrThrow({
    where: { publicToken: "ekonomika-a-prazdny-stav" },
  })
  const other = await prisma.costCategory.findFirstOrThrow({
    where: { eventId, defaultKey: "OTHER" },
  })
  await prisma.costCategory.update({
    where: { id: other.id },
    data: { position: other.position + 1 },
  })
  await prisma.costCategory.create({
    data: { organizationId, eventId, name: "Propagace", position: other.position },
  })
  await seedCosts(prisma, organizationId, "ekonomika-a-prazdny-stav", [
    { category: "VENUE", name: "Pronájem chaty", amount: 62_000 },
    { category: "VENUE", name: "Energie a závěrečný úklid", amount: 6_000 },
    { category: "TRANSPORT", name: "Autobus tam a zpět", amount: 18_000 },
    { category: "FOOD", name: "Strava a pitný režim", calculation: "PER_PARTICIPANT", amount: 750 },
    { category: "STAFF", name: "Vedoucí", calculation: "PER_COUNT", amount: 3_500, quantity: 6 },
    { category: "STAFF", name: "Zdravotník", calculation: "PER_COUNT", amount: 4_000, quantity: 2 },
    {
      category: "MATERIALS_AND_PROGRAMME",
      name: "Materiál na dílny a hry",
      calculation: "PER_COUNT",
      amount: 150,
      quantity: 40,
    },
    {
      category: "MATERIALS_AND_PROGRAMME",
      name: "Vstupné na výlet",
      calculation: "PER_PARTICIPANT",
      amount: 120,
    },
    { category: "Propagace", name: "Letáky a plakáty", amount: 1_500 },
    { category: "OTHER", name: "Pojištění akce", amount: 4_000 },
    { category: "OTHER", name: "Rezerva na nečekané výdaje", amount: 5_000 },
  ])

  // --- B: applications running, below the break-even point ----------------------------------
  const bApplicants = split(people(30, 15), [
    ...range(0, 18).map(() => [0]),
    ...range(18, 30).map(() => [1]),
  ])
  await createEvent(prisma, {
    ...common,
    name: "B – Přihlášky běží: ještě ve ztrátě (před bodem zvratu)",
    description: "Dva týdenní turnusy, přihlášek zatím málo na pokrytí nákladů.",
    location: "Chata Pod Hájem, Sázava",
    publicToken: "ekonomika-b-ztrata",
    contact: { email: "kemp@example.com", phone: "+420 777 000 202" },
    terms: terms(["2027-06-20", "2027-06-26", 3_800], ["2027-06-27", "2027-07-03", 4_200]),
    rooms: rooms(4, 4),
    applicants: bApplicants,
    payments: Object.fromEntries(
      bApplicants.map((_, i): [number, SeedPayment] => [i, i % 3 === 0 ? "half" : "full"]),
    ),
    arrival: { first: new Date("2026-11-02T18:00:00+01:00"), intervalMs: 17 * 3_600_000 },
  })
  await seedCosts(prisma, organizationId, "ekonomika-b-ztrata", [
    ...planCosts("summer").map((line, i) =>
      i === 0
        ? { ...line, expenses: [[30_000, "2026-11-10", "Záloha na chatu"]] as CostLine["expenses"] }
        : i === 1
          ? {
              ...line,
              expenses: [[9_000, "2026-11-20", "Záloha na autobus"]] as CostLine["expenses"],
            }
          : line,
    ),
  ])

  // --- C: applications running, past the break-even point (also the demo for exports etc.) --
  const cApplicants = split(people(30, 15), [
    ...range(0, 18).map(() => [0, 1]),
    ...range(18, 30).map(() => [0]),
  ])
  // The demo participant account, to show the board and the application from their side.
  Object.assign(cApplicants[17], {
    firstName: "Karel",
    lastName: "Kamarádský",
    email: "togena.team1@gmail.com",
    userId: participantId,
  })
  cApplicants[5].individualAccommodation = { note: "Dítě špatně spí, prosíme o menší pokoj." }
  const cPayments: Record<number, SeedPayment> = Object.fromEntries(
    cApplicants.map((_, i): [number, SeedPayment] => [i, "full"]),
  )
  for (const unpaid of [7, 22, 27]) delete cPayments[unpaid]
  await createEvent(prisma, {
    ...common,
    name: "C – Přihlášky běží: v zisku (po bodu zvratu), souhrny a exporty",
    description:
      "Dva týdenní turnusy, přihlášek už je dost na zisk. Na této akci jsou i doprava, strava, program a nástěnka.",
    location: "Tábořiště U Rybníka, Sázava",
    publicToken: "ekonomika-c-zisk",
    contact: { email: "kemp@example.com", phone: "+420 777 000 203" },
    terms: terms(["2027-07-04", "2027-07-10", 3_800], ["2027-07-11", "2027-07-17", 4_200]),
    rooms: rooms(4, 4),
    applicants: cApplicants,
    payments: cPayments,
    arrival: { first: new Date("2026-11-02T18:00:00+01:00"), intervalMs: 17 * 3_600_000 },
  })
  await seedCosts(prisma, organizationId, "ekonomika-c-zisk", [
    ...planCosts("summer").map((line, i) =>
      i === 0
        ? { ...line, expenses: [[31_000, "2026-11-08", "Záloha na chatu"]] as CostLine["expenses"] }
        : i === 1
          ? {
              ...line,
              expenses: [[9_000, "2026-11-18", "Záloha na autobus"]] as CostLine["expenses"],
            }
          : i === 4
            ? {
                ...line,
                expenses: [
                  [4_200, "2026-11-25", "Nákup materiálu na dílny"],
                ] as CostLine["expenses"],
              }
            : line,
    ),
  ])
  await seedCampDetails(prisma, { organizationId, recordedById, token: "ekonomika-c-zisk" })

  // --- D: all terms are over, expenses are still being added --------------------------------
  const dApplicants = split(people(30, 0), [
    ...range(0, 14).map(() => [0, 1]),
    ...range(14, 22).map(() => [0]),
    ...range(22, 30).map(() => [1]),
  ])
  const debtors = ["Dlužná", "Dlužník"]
  const dPayments: Record<number, SeedPayment> = Object.fromEntries(
    dApplicants.map((app, i): [number, SeedPayment] => [
      i,
      app.lastName === "Dlužník" ? "half" : "full",
    ]),
  )
  delete dPayments[dApplicants.findIndex((app) => app.lastName === "Dlužná")]
  await createEvent(prisma, {
    ...common,
    name: "D – Po termínech: dodatečné zadávání výdajů",
    description: "Oba víkendy proběhly, faktury ještě docházejí.",
    location: "Chata Sluneční, Rokytnice",
    publicToken: "ekonomika-d-po-terminech",
    contact: { email: "kemp@example.com", phone: "+420 777 000 204" },
    terms: terms(["2026-10-30", "2026-11-01", 3_400], ["2026-11-20", "2026-11-22", 3_800]),
    rooms: rooms(3, 4),
    applicants: dApplicants,
    payments: dPayments,
    arrival: { first: new Date("2026-08-20T18:00:00+02:00"), intervalMs: 14 * 3_600_000 },
  })
  await seedCosts(prisma, organizationId, "ekonomika-d-po-terminech", [
    ...planCosts("weekend").map((line, i) => ({
      ...line,
      // The insurance has no invoice yet: the organizer adds it, along with others, afterwards.
      expenses: (
        [
          [[48_000, "2026-10-12", "Pronájem chaty podle faktury"]],
          [[12_800, "2026-11-23", "Autobusy: faktura včetně čekání"]],
          [[27_900, "2026-11-24", "Nákupy potravin a pečivo"]],
          [[18_000, "2026-11-25", "Odměny vedoucím a zdravotníkovi"]],
          [[4_150, "2026-11-02", "Materiál na dílny a hry"]],
          undefined,
        ] as (CostLine["expenses"] | undefined)[]
      )[i],
    })),
  ])
  await archiveConfirmed(prisma, "ekonomika-d-po-terminech", debtors)

  // --- E: finished, all items but one closed ---------------------------------------------------------
  const eApplicants = split(people(30, 15), [
    ...range(0, 6).map(() => [0, 1]),
    ...range(6, 24).map(() => [0]),
    ...range(24, 30).map(() => [1]),
  ])
  await createEvent(prisma, {
    ...common,
    name: "E – Hotovo: uzavřené položky a výsledek akce",
    description: "Celý kemp proběhl a všechny náklady jsou uzavřené.",
    location: "Tábořiště U Rybníka, Sázava",
    publicToken: "ekonomika-e-hotovo",
    contact: { email: "kemp@example.com", phone: "+420 777 000 205" },
    terms: terms(["2026-07-05", "2026-07-11", 3_900], ["2026-07-12", "2026-07-18", 4_300]),
    rooms: rooms(3, 5),
    applicants: eApplicants,
    payments: Object.fromEntries(eApplicants.map((_, i): [number, SeedPayment] => [i, "full"])),
    arrival: { first: new Date("2026-04-10T18:00:00+02:00"), intervalMs: 14 * 3_600_000 },
  })
  const closed = "2026-08-10"
  await seedCosts(prisma, organizationId, "ekonomika-e-hotovo", [
    ...planCosts("summer").map((line, i) => ({
      ...line,
      // The venue stays open, to be closed live in the demo: its plan is well above what was paid.
      closedOn: i === 0 ? undefined : closed,
      expenses: (
        [
          [
            [20_000, "2026-05-15", "Záloha na chatu"],
            [30_000, "2026-07-20", "Doplatek za chatu"],
          ],
          [[18_000, "2026-07-19", "Autobusy tam a zpět"]],
          [
            [14_000, "2026-07-03", "Potraviny na první týden"],
            [12_400, "2026-07-10", "Potraviny na druhý týden"],
          ],
          [[28_000, "2026-07-22", "Odměny vedoucím a zdravotníkovi"]],
          [[5_400, "2026-07-01", "Materiál na dílny a hry"]],
          [[3_650, "2026-06-20", "Pojištění akce"]],
        ] as CostLine["expenses"][]
      )[i],
    })),
  ])
  await archiveConfirmed(prisma, "ekonomika-e-hotovo", [])
}

/** Confirmed terms that have passed and are paid become archived, as the nightly job would do. */
async function archiveConfirmed(
  prisma: PrismaService,
  token: string,
  stillOwing: string[],
): Promise<void> {
  await prisma.applicationTerm.updateMany({
    where: {
      status: "CONFIRMED",
      application: { event: { publicToken: token }, lastName: { notIn: stillOwing } },
    },
    data: { status: "ARCHIVED" },
  })
}

async function seedCosts(
  prisma: PrismaService,
  organizationId: string,
  token: string,
  lines: CostLine[],
): Promise<void> {
  const event = await prisma.event.findUniqueOrThrow({ where: { publicToken: token } })
  const categories = await prisma.costCategory.findMany({ where: { eventId: event.id } })
  for (const line of lines) {
    const category = categories.find(
      (c) => c.defaultKey === line.category || c.name === line.category,
    )!
    const item = await prisma.costItem.create({
      data: {
        organizationId,
        eventId: event.id,
        categoryId: category.id,
        name: line.name,
        calculation: line.calculation,
        amount: line.amount,
        quantity: line.quantity,
        closedAt: line.closedOn ? date(line.closedOn) : undefined,
      },
    })
    for (const [amount, day, description] of line.expenses ?? []) {
      await prisma.expense.create({
        data: {
          organizationId,
          eventId: event.id,
          costItemId: item.id,
          amount,
          date: date(day),
          description,
        },
      })
    }
  }
}

/** Transport, meal restrictions, arrivals, program and board of event C. */
async function seedCampDetails(
  prisma: PrismaService,
  context: { organizationId: string; recordedById: string; token: string },
): Promise<void> {
  const { organizationId, recordedById, token } = context
  const event = await prisma.event.findUniqueOrThrow({
    where: { publicToken: token },
    include: {
      terms: { orderBy: { number: "asc" } },
      applications: { orderBy: { number: "asc" } },
    },
  })
  const [first, second] = event.terms
  const day = (term: { startsOn: Date }, offset: number): string => {
    const d = new Date(term.startsOn)
    d.setUTCDate(d.getUTCDate() + offset)
    return d.toISOString().slice(0, 10)
  }

  // Transport: one shared bus per term and a few families coming on their own.
  for (const term of event.terms) {
    const bus = await prisma.transport.create({
      data: {
        organizationId,
        termId: term.id,
        kind: "SCHEDULED",
        name: "Společný autobus z Prahy",
        departurePlace: "Praha, Florenc, stanoviště 12",
        departureAt: new Date(`${day(term, 0)}T08:00:00+02:00`),
        instructions: "Příjezd nejpozději 15 minut před odjezdem, s sebou občanku a pojišťovnu.",
      },
    })
    const own = await prisma.transport.create({
      data: {
        organizationId,
        termId: term.id,
        kind: "OWN",
        name: "Vlastní doprava",
        instructions: "Parkovat se dá na louce před chatou. Ubytování od 14:00.",
      },
    })
    const confirmed = await prisma.applicationTerm.findMany({
      where: { termId: term.id, status: "CONFIRMED" },
      orderBy: { application: { number: "asc" } },
    })
    for (const [i, applicationTerm] of confirmed.entries()) {
      await prisma.applicationTerm.update({
        where: { id: applicationTerm.id },
        data: { transportId: i === 3 || i === 10 ? own.id : bus.id },
      })
    }
  }

  // Meals: vegetarian, gluten-free (one child has both) and lactose-free.
  const options = await Promise.all(
    ["Vegetariánská", "Bezlepková", "Bez laktózy"].map((name, position) =>
      prisma.mealOption.create({ data: { organizationId, eventId: event.id, name, position } }),
    ),
  )
  for (const [i, application] of event.applications.entries()) {
    const picked = [
      ...(i % 5 === 1 ? [options[0]] : []),
      ...(i % 7 === 3 || i === 6 ? [options[1]] : []),
      ...(i === 13 ? [options[2]] : []),
    ]
    await prisma.application.update({
      where: { id: application.id },
      data: {
        mealOptions: { connect: picked.map(({ id }) => ({ id })) },
        noMealRestrictions: picked.length === 0 && i !== 3,
        ...(i === 3 && { allergies: "Alergie na ořechy" }),
      },
    })
  }

  // Three kinds of arrival and departure, so the kitchen summary has something to count.
  const adjust = (
    indexes: number[],
    data: { lateArrivalAt?: Date; earlyDepartureAt?: Date },
  ): Promise<unknown> =>
    prisma.applicationTerm.updateMany({
      where: {
        termId: first.id,
        applicationId: { in: indexes.map((i) => event.applications[i].id) },
      },
      data,
    })
  await adjust([4, 9], { lateArrivalAt: new Date(`${day(first, 0)}T18:00:00+02:00`) })
  await adjust([8, 15], { earlyDepartureAt: new Date(`${day(first, 6)}T10:00:00+02:00`) })
  await adjust([20], { lateArrivalAt: new Date(`${day(first, 1)}T12:30:00+02:00`) })

  // A light program of the first term, to try dragging blocks around. The third day has no evening
  // block, to show copying a single block.
  const program: [string, string, string, string][][] = [
    [
      ["15:00", "17:00", "Příjezd a ubytování", "Chata"],
      ["19:30", "21:00", "Seznamovací večer", "Louka"],
    ],
    [
      ["09:30", "12:00", "Orientační běh", "Les"],
      ["14:30", "17:30", "Stavba pevnosti", "Les"],
      ["19:30", "21:30", "Táborák a písničky", "Ohniště"],
    ],
    [
      ["09:30", "12:00", "Řemeslné dílny", "Jídelna"],
      ["14:30", "17:30", "Koupání a vodní hry", "Rybník"],
    ],
    [
      ["09:00", "16:00", "Celodenní výlet na rozhlednu", "Rozhledna"],
      ["19:30", "21:30", "Promítání pod hvězdami", "Louka"],
    ],
    // Left empty to show copying a whole day.
    [],
    [
      ["09:30", "12:00", "První pomoc hrou", "Chata"],
      ["14:30", "17:30", "Stezka odvahy: příprava", "Les"],
      ["20:00", "22:00", "Stezka odvahy", "Les"],
    ],
    [
      ["09:30", "11:00", "Balení a úklid", "Chata"],
      ["11:00", "12:00", "Vyhlášení a zakončení", "Jídelna"],
    ],
  ]
  await prisma.programBlock.createMany({
    data: program.flatMap((blocks, offset) =>
      blocks.map(([startTime, endTime, name, place]) => ({
        organizationId,
        termId: first.id,
        date: date(day(first, offset)),
        startTime,
        endTime,
        name,
        place,
      })),
    ),
  })

  // Rooms: everyone confirmed has a bed, rooms filled one by one by gender. Not published yet.
  for (const term of event.terms) {
    const termRooms = await prisma.room.findMany({
      where: { termId: term.id },
      orderBy: { name: "asc" },
    })
    const beds = termRooms.flatMap((room) => Array.from({ length: room.capacity }, () => room))
    const confirmed = await prisma.applicationTerm.findMany({
      where: { termId: term.id, status: "CONFIRMED" },
      include: { application: true },
      orderBy: { application: { number: "asc" } },
    })
    await prisma.roomAssignment.createMany({
      data: (["FEMALE", "MALE"] as const).flatMap((gender) => {
        const genderBeds = beds.filter((room) => room.gender === gender)
        return confirmed
          .filter(({ application }) => application.gender === gender)
          .map((applicationTerm, i) => ({
            organizationId,
            applicationTermId: applicationTerm.id,
            roomId: genderBeds[i].id,
          }))
      }),
    })
  }

  const posts: [string, string, string[], string][] = [
    [
      "Vítejte na kempu!",
      "Ahoj kempaři,\nuž se na vás těšíme. Všechny informace najdete tady na nástěnce, tak ji občas otevřete.",
      [first.id, second.id],
      "2026-11-05T10:00:00+01:00",
    ],
    [
      "Co si zabalit",
      "Spacák, pláštěnku, pevné boty, plavky, baterku a láhev na vodu.\nMobily nechte raději doma, ať si užijeme tábor.",
      [first.id, second.id],
      "2026-11-12T16:30:00+01:00",
    ],
    [
      "Sraz u autobusu",
      "Autobus odjíždí v 8:00 z Prahy, Florenc, stanoviště 12. Prosíme o příchod 15 minut předem.",
      [first.id],
      "2026-11-26T09:00:00+01:00",
    ],
    [
      "Druhý týden: nově i koupání",
      "V druhém týdnu přidáváme odpoledne u rybníka. Vezměte si plavky a ručník.",
      [second.id],
      "2026-11-30T12:00:00+01:00",
    ],
  ]
  for (const [title, body, termIds, createdAt] of posts) {
    await prisma.eventPost.create({
      data: {
        organizationId,
        eventId: event.id,
        title,
        body,
        createdById: recordedById,
        createdAt: new Date(createdAt),
        terms: { create: termIds.map((termId) => ({ termId })) },
      },
    })
  }
}
