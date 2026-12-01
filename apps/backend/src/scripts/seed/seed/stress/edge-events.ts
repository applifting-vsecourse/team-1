import { SEED_PHOTOS } from "@/scripts/seed/seed/seed-photos"
import { buildEvent, StressApplicant, StressRoom, StressTerm } from "./builder"
import { StressContext, VOLUME } from "./context"
import { EVENT_NAMES, exactly, LIMITS, personName } from "./texts"

type EdgeEvent = {
  token: string
  name: string
  terms: StressTerm[]
  applicants?: (ctx: StressContext) => StressApplicant[]
  evaluationModePending?: boolean
}

const room = (
  name: string,
  capacity: number,
  gender: "FEMALE" | "MALE" | null = "FEMALE",
): StressRoom => ({
  name,
  capacity,
  gender,
})
const term = (over: Partial<StressTerm> = {}): StressTerm => ({
  name: null,
  startsOn: "2028-08-07",
  endsOn: "2028-08-13",
  priceCzk: 3000,
  rooms: [room("Dámský", 4), room("Pánský", 4, "MALE")],
  ...over,
})

function people(
  ctx: StressContext,
  count: number,
  termIndexes: number[],
  offset = 0,
): StressApplicant[] {
  return Array.from({ length: count }, (_, i) => ({
    ...personName(ctx.rng, i + offset, 1000),
    birthDate: "1995-04-12",
    gender: i % 2 === 0 ? ("FEMALE" as const) : ("MALE" as const),
    email: `stress-e${offset + i}-${termIndexes.join("")}@example.com`,
    termIndexes,
  }))
}

const EDGE: EdgeEvent[] = [
  { token: "stress-bez-terminu", name: "Hranice: akce bez termínů", terms: [] },
  {
    token: "stress-bez-pokoju",
    name: "Hranice: akce bez pokojů",
    terms: [term({ rooms: [] }), term({ rooms: [], startsOn: "2028-09-04", endsOn: "2028-09-10" })],
  },
  {
    token: "stress-bez-prihlasek",
    name: "Hranice: akce bez přihlášek",
    terms: [term(), term({ startsOn: "2028-09-04", endsOn: "2028-09-10" })],
  },
  {
    token: "stress-jediny-termin",
    name: "Hranice: jediný termín",
    terms: [term()],
    applicants: (ctx) => people(ctx, 10, [0]),
  },
  {
    token: "stress-zruseny-termin",
    name: "Hranice: zrušený termín a zrušená akce",
    terms: [
      term({ cancelled: true }),
      term({ cancelled: true, startsOn: "2028-09-04", endsOn: "2028-09-10" }),
    ],
    applicants: (ctx) => people(ctx, 12, [0, 1]),
  },
  {
    token: "stress-pozastavene",
    name: "Hranice: pozastavené přihlášky (režim nezvolen)",
    terms: [term()],
    evaluationModePending: true,
  },
  {
    token: "stress-kapacity",
    name: EVENT_NAMES.emoji,
    terms: [
      term({
        name: "Kapacita 1",
        rooms: [room("Jediné lůžko D", 1), room("Jediné lůžko P", 1, "MALE")],
      }),
      term({ name: "Kapacita 500", rooms: [room("Sál", 500, null)], roomMode: "SHARED" }),
      term({ name: "Plný", rooms: [room("D", 2), room("P", 2, "MALE")] }),
      term({ name: "Prázdný" }),
      term({ name: "Cena 0 Kč", priceCzk: 0 }),
      term({ name: "Cena 1 000 000 Kč", priceCzk: 1_000_000 }),
    ],
    applicants: (ctx) => [
      ...people(ctx, 4, [0], 100),
      ...people(ctx, 3, [1], 200),
      ...people(ctx, 8, [2], 300),
      ...people(ctx, 3, [4, 5], 400),
    ],
  },
  {
    token: "stress-html-mezery",
    name: EVENT_NAMES.html,
    terms: [term({ name: '<b>Tučný</b> "termín"' })],
    applicants: (ctx) => people(ctx, 3, [0], 600),
  },
  {
    token: "stress-mezery-v-nazvu",
    name: EVENT_NAMES.spaces,
    terms: [term({ name: "  Termín s mezerami  " })],
  },
]

/** A 999-term event: the largest term number, so the variable symbol reaches `…999`. */
function termsOf999(): StressTerm[] {
  return Array.from({ length: 999 }, (_, i) => {
    const d = new Date(Date.UTC(2028, 0, 1 + i * 3))
    const e = new Date(Date.UTC(2028, 0, 3 + i * 3))
    return term({
      startsOn: d.toISOString().slice(0, 10),
      endsOn: e.toISOString().slice(0, 10),
      rooms: [room("Pokoj", 2, null)],
      roomMode: "SHARED",
      priceCzk: 100 + (i % 50),
    })
  })
}

export async function seedEdgeEvents(ctx: StressContext): Promise<void> {
  const all: EdgeEvent[] = [
    ...EDGE,
    {
      token: "stress-999-terminu",
      name: "Hranice: 999 termínů (VS …999)",
      terms: termsOf999(),
      applicants: (ctx2) => people(ctx2, 3, [0, 500, 998], 700),
    },
  ]
  for (const edge of all) {
    await buildEvent(ctx.prisma, {
      organizationId: ctx.organizationId,
      recordedById: ctx.organizer.id,
      publicToken: edge.token,
      name: edge.name,
      description: exactly("Hraniční scénář. ", 200),
      location: "Praha",
      evaluationMode: "AUTOMATIC",
      evaluationModePending: edge.evaluationModePending,
      terms: edge.terms,
      applicants: edge.applicants?.(ctx) ?? [],
    })
  }
}

/** A valid JPEG of exactly `target` bytes: comment segments (FFFE) inserted right after the SOI marker. */
function jpegOfSize(source: Buffer, target: number): Uint8Array {
  const fill = target - source.length
  if (fill < 0) throw new Error("Source photo is larger than the target size.")
  const parts: Buffer[] = [source.subarray(0, 2)]
  let left = fill
  while (left > 0) {
    // One segment is 2 marker bytes + 2 length bytes + data; the length field counts itself (max 65535).
    let total = Math.min(left, 65537)
    if (left - total > 0 && left - total < 4) total = left - 4
    const data = Buffer.alloc(total - 4, 0x20)
    const segment = Buffer.concat([Buffer.from([0xff, 0xfe, 0, 0]), data])
    segment.writeUInt16BE(total - 2, 2)
    parts.push(segment)
    left -= total
  }
  parts.push(source.subarray(2))
  const out = Buffer.concat(parts)
  if (out.length !== target) throw new Error(`Photo size ${out.length} != ${target}`)
  return new Uint8Array(out)
}

/** Many events in the organizer's list; the first one with a photo of the largest allowed size. */
export async function seedManyEvents(ctx: StressContext): Promise<void> {
  const bigPhoto = jpegOfSize(SEED_PHOTOS.campfire, LIMITS.photoBytes)
  for (let i = 1; i <= VOLUME.manyEvents; i++) {
    const num = String(i).padStart(2, "0")
    await buildEvent(ctx.prisma, {
      organizationId: ctx.organizationId,
      recordedById: ctx.organizer.id,
      publicToken: `stress-mnoho-akci-${num}`,
      name: `Akce č. ${num} – ${exactly("dlouhý název pro seznam ", 60)}`,
      evaluationMode: i % 2 === 0 ? "AUTOMATIC" : "MANUAL",
      photo:
        i === 1
          ? { fileName: "stress-2mb.jpg", contentType: "image/jpeg", data: bigPhoto }
          : undefined,
      terms: [
        term({
          startsOn: `2028-0${1 + (i % 9)}-20`,
          endsOn: `2028-0${1 + (i % 9)}-26`,
          priceCzk: 2500,
        }),
      ],
      applicants: [],
    })
  }
}
