import { Gender } from "@/generated/prisma/client"
import {
  buildEvent,
  BuiltEvent,
  StressApplicant,
  StressPayment,
  StressRoom,
  StressTerm,
} from "./builder"
import { STRESS_MARKER_TOKEN, StressContext, VOLUME } from "./context"
import {
  ALLERGY_TEXTS,
  EVENT_NAMES,
  exactly,
  fit,
  healthNote,
  LIMITS,
  LONG_DESCRIPTION,
  longEmail,
  MEAL_OPTION_NAMES,
  personName,
  PHONES,
} from "./texts"

/** Index of the terms with a special role; the rest are ordinary weeks. */
export const BIG = {
  past: 0,
  yearBoundary: 1,
  dstSpring: 2,
  dstAutumn: 3,
  overlapA: 4,
  overlapB: 5,
  months: 6,
  free: 7,
  expensive: 8,
  cheap: 9,
  /** Small capacity, a long waitlist. */
  hot: 10,
  /** Hundreds of rooms. */
  bigRooms: 11,
  /** Completely full: every bed taken. */
  full: 12,
  /** Nobody applies. */
  empty: 13,
  /** One bed per gender. */
  oneBed: 14,
} as const

const addDays = (iso: string, days: number): string => {
  const d = new Date(`${iso}T00:00:00.000Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function pairRooms(prefix: string, pairs: number, capacity: number): StressRoom[] {
  return Array.from({ length: pairs }, (_, i): StressRoom[] => [
    { name: `${prefix} D${i + 1}`, capacity, gender: "FEMALE" as Gender },
    { name: `${prefix} P${i + 1}`, capacity, gender: "MALE" as Gender },
  ]).flat()
}

/** Rooms of 1–50 beds, extra beds, individual rooms and a few long names. */
export function manyRooms(count: number): StressRoom[] {
  return Array.from({ length: count }, (_, i): StressRoom => {
    const capacity = i % 30 === 0 ? 50 : i % 10 === 0 ? 20 : i % 7 === 0 ? 1 : 2 + (i % 7)
    const individual = i % 25 === 3
    return {
      name:
        i % 40 === 5
          ? fit(`Pokoj ${i + 1} ${exactly("s velmi dlouhým názvem ", 120)}`, LIMITS.roomName)
          : `Pokoj ${i + 1}`,
      capacity,
      extraBeds: i % 9 === 0 ? 2 : 0,
      gender: individual ? null : i % 2 === 0 ? "FEMALE" : "MALE",
      individual,
    }
  })
}

export function bigTerms(count: number): StressTerm[] {
  return Array.from({ length: count }, (_, i): StressTerm => {
    // Far in the future: a waitlist in a term that has started would be cancelled with e-mails.
    const base = addDays("2028-01-10", i * 7)
    const ordinary: StressTerm = {
      name:
        i % 3 === 0
          ? null
          : i % 11 === 0
            ? exactly(`Turnus ${i + 1} s velmi dlouhým názvem `, LIMITS.termName)
            : `Turnus ${i + 1}`,
      startsOn: base,
      endsOn: addDays(base, 6),
      priceCzk: 2000 + (i % 7) * 500,
      rooms: pairRooms(`T${i + 1}`, 3, 4),
    }
    switch (i) {
      case BIG.past:
        return {
          ...ordinary,
          name: "Termín v minulosti",
          startsOn: "2026-03-01",
          endsOn: "2026-03-07",
          priceCzk: 1500,
        }
      case BIG.yearBoundary:
        return {
          ...ordinary,
          name: "Přes přelom roku",
          startsOn: "2028-12-28",
          endsOn: "2029-01-04",
        }
      case BIG.dstSpring:
        return {
          ...ordinary,
          name: "Změna času na letní",
          startsOn: "2028-03-25",
          endsOn: "2028-03-27",
        }
      case BIG.dstAutumn:
        return {
          ...ordinary,
          name: "Změna času na zimní",
          startsOn: "2028-10-28",
          endsOn: "2028-10-30",
        }
      case BIG.overlapA:
        return {
          ...ordinary,
          name: "Překrývající se A",
          startsOn: "2028-07-03",
          endsOn: "2028-07-10",
        }
      case BIG.overlapB:
        return {
          ...ordinary,
          name: "Překrývající se B",
          startsOn: "2028-07-06",
          endsOn: "2028-07-13",
        }
      case BIG.months:
        return {
          ...ordinary,
          name: "Tři měsíce",
          startsOn: "2028-07-01",
          endsOn: "2028-09-30",
          priceCzk: 45000,
        }
      case BIG.free:
        return { ...ordinary, name: "Zdarma (0 Kč)", priceCzk: 0 }
      case BIG.expensive:
        return { ...ordinary, name: "Nejvyšší cena", priceCzk: LIMITS.termPriceMax }
      case BIG.cheap:
        return { ...ordinary, name: "Cena 1 Kč", priceCzk: 1 }
      case BIG.hot:
        return { ...ordinary, name: "Nápor (malá kapacita)", rooms: pairRooms("H", 5, 2) }
      case BIG.bigRooms:
        return { ...ordinary, name: "Stovky pokojů", rooms: [] }
      case BIG.full:
        return { ...ordinary, name: "Úplně plný", rooms: pairRooms("F", 2, 2) }
      case BIG.empty:
        return { ...ordinary, name: "Úplně prázdný" }
      case BIG.oneBed:
        return {
          ...ordinary,
          name: "Kapacita 1",
          rooms: [
            { name: "Jediné lůžko D", capacity: 1, gender: "FEMALE" },
            { name: "Jediné lůžko P", capacity: 1, gender: "MALE" },
          ],
        }
      default:
        return ordinary
    }
  })
}

function paymentFor(index: number, rng: StressContext["rng"]): StressPayment | undefined {
  const roll = index % 20
  if (roll < 4) return undefined
  if (roll < 9) return { kind: "full" }
  if (roll < 11) return { kind: "half" }
  if (roll < 13) return { kind: "over", extraCzk: 500 + rng.int(0, 9) * 100 }
  if (roll < 18) return { kind: "parts", count: rng.int(3, 8) }
  if (roll < 19) return { kind: "refund", extraCzk: 1000 }
  return { kind: "amount", czk: rng.int(1, 20) * 100 }
}

export async function seedBigEvent(ctx: StressContext): Promise<BuiltEvent> {
  const { rng } = ctx
  const terms = bigTerms(VOLUME.bigEventTerms)
  terms[BIG.bigRooms].rooms = manyRooms(VOLUME.roomsInBigTerm)
  const special: number[] = [BIG.empty, BIG.full, BIG.hot, BIG.bigRooms, BIG.oneBed]
  const eligible = terms.map((_, i) => i).filter((i) => !special.includes(i))

  const mealOptions = MEAL_OPTION_NAMES.slice(0, LIMITS.mealOptionsMax)
  const applicants: StressApplicant[] = []
  let seq = 0
  const make = (over: Partial<StressApplicant> & { termIndexes: number[] }): StressApplicant => {
    const i = seq++
    const name = personName(rng, i)
    return {
      ...name,
      birthDate: `${1985 + (i % 30)}-${String(1 + (i % 12)).padStart(2, "0")}-${String(1 + (i % 27)).padStart(2, "0")}`,
      gender: i % 2 === 0 ? "FEMALE" : "MALE",
      email: i % 53 === 0 ? longEmail(`stress.p${i}`) : `stress-p${i}@example.com`,
      phone: PHONES[i % PHONES.length],
      allergies: ALLERGY_TEXTS[i % ALLERGY_TEXTS.length],
      specialRequest: i % 17 === 0 ? exactly("Prosíme o klidnější pokoj. ", 1000) : null,
      mealOptionIndexes: i % 4 === 0 ? [] : [i % mealOptions.length, (i * 3) % mealOptions.length],
      noMealRestrictions: i % 4 === 0,
      health: i % 6 === 0 ? healthNote(i) : undefined,
      individualAccommodation: i % 29 === 0,
      accommodationRequest:
        i % 29 === 0
          ? exactly("Prosíme o samostatný pokoj z rodinných důvodů. ", LIMITS.accommodationNote)
          : null,
      payment: paymentFor(i, rng),
      roomWishes: i % 10 === 0 ? ["Jana Nováková", "Petr Svoboda"] : [],
      ...over,
    }
  }

  // The applicant who is in every term (and pays in many parts): detail, form and status overview.
  applicants.push(
    make({
      firstName: "Všude",
      lastName: "Zapsaná",
      gender: "FEMALE",
      userId: ctx.participant.id,
      email: ctx.participant.email,
      termIndexes: terms.map((_, i) => i),
      payment: { kind: "parts", count: 25 },
    }),
  )
  // A big group with the same first and last name (distinguishable only by e-mail).
  for (let k = 0; k < VOLUME.groupSameName; k++) {
    applicants.push(
      make({
        firstName: "Jan",
        lastName: "Novák",
        gender: "MALE",
        termIndexes: [eligible[k % eligible.length], BIG.bigRooms],
      }),
    )
  }
  // The participant account with many separate applications, and one submission of several people.
  for (let k = 0; k < VOLUME.participantApplications; k++) {
    applicants.push(
      make({
        userId: ctx.participant.id,
        email: ctx.participant.email,
        termIndexes: [eligible[(k * 2) % eligible.length], eligible[(k * 2 + 1) % eligible.length]],
        payment: k % 3 === 0 ? { kind: "full" } : k % 3 === 1 ? { kind: "half" } : undefined,
      }),
    )
  }
  for (let k = 0; k < VOLUME.participantGroupSize; k++) {
    applicants.push(
      make({
        userId: ctx.participant.id,
        email: ctx.participant.email,
        firstName: k === 0 ? "Rodič" : `Dítě${k}`,
        lastName: "Hromadná",
        termIndexes: eligible.slice(0, 5),
        groupWithPrevious: k > 0,
      }),
    )
  }
  // The hot term: more applicants than beds (10), the rest queue up.
  for (let k = 0; k < VOLUME.waitlistDepth + 14; k++) {
    applicants.push(make({ termIndexes: [BIG.hot, eligible[k % eligible.length]] }))
  }
  // Fill the full term (8 beds) and the term with one bed per gender.
  for (let k = 0; k < 12; k++) applicants.push(make({ termIndexes: [BIG.full, BIG.oneBed] }))
  // Many applicants for the term with hundreds of rooms.
  const bigRoomApplicants = Math.round(VOLUME.bigEventApplications * 0.4)
  for (let k = 0; k < bigRoomApplicants && applicants.length < VOLUME.bigEventApplications; k++) {
    applicants.push(make({ termIndexes: [BIG.bigRooms] }))
  }
  // The rest: one to three terms, some cancelled by the participant.
  while (applicants.length < VOLUME.bigEventApplications) {
    const count = rng.int(1, 3)
    const picks = new Set<number>()
    while (picks.size < count) picks.add(rng.pick(eligible))
    applicants.push(
      make({
        termIndexes: [...picks],
        cancelledTermIndexes: rng.chance(0.05) ? [0] : undefined,
      }),
    )
  }

  const built = await buildEvent(ctx.prisma, {
    organizationId: ctx.organizationId,
    recordedById: ctx.organizer.id,
    publicToken: STRESS_MARKER_TOKEN,
    name: EVENT_NAMES.long,
    description: LONG_DESCRIPTION,
    location: exactly("Rekreační areál Dlouhá louka u Velkého rybníka ", 200),
    evaluationMode: "AUTOMATIC",
    contactEmail: "kontakt@example.com",
    contactPhone: "+420 777 123 456",
    cancellationStartsOn: "2028-01-01",
    cancellationTerms: exactly("Storno podmínky: do 30 dní před začátkem zdarma. ", 3000),
    mealOptions,
    terms,
    applicants,
    arrival: { first: new Date(Date.now() - 3 * 86_400_000), intervalMs: 90_000 },
  })
  return built
}
