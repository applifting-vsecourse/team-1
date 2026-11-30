import { Rng } from "./rng"

/** Limits of the validation (DTOs), so the data sits exactly on the edge, never over it. */
export const LIMITS = {
  personName: 100,
  email: 254,
  phone: 40,
  eventName: 200,
  termName: 200,
  eventDescription: 5000,
  roomName: 100,
  mealOption: 100,
  mealOptionsMax: 20,
  allergies: 1000,
  health: 2000,
  accommodationNote: 2000,
  programName: 100,
  programPlace: 200,
  programDescription: 2000,
  transportName: 100,
  transportPlace: 200,
  termPriceMax: 1_000_000,
  photoBytes: 2 * 1024 * 1024,
} as const

export const fit = (text: string, max: number): string => Array.from(text).slice(0, max).join("")

/** Repeats `base` until the text has exactly `length` characters (code points). */
export function exactly(base: string, length: number): string {
  let out = ""
  while (Array.from(out).length < length) out += base
  return fit(out, length)
}

const FIRST = [
  "Jan",
  "Petra",
  "Tomáš",
  "Eliška",
  "Ondřej",
  "Kateřina",
  "Štěpán",
  "Žofie",
  "Řehoř",
  "Ludmila",
]
const LAST = [
  "Novák",
  "Svobodová",
  "Dvořák",
  "Černý",
  "Procházková",
  "Němec",
  "Hájek",
  "Říha",
  "Žďárský",
  "Čermáková",
]

export const EXTREME_FIRST_NAMES = [
  exactly("Kryštof ", LIMITS.personName).trim(),
  "Anna-Marie Josefa",
  "Jean-Baptiste",
  "Ä",
  "Václav",
  "  Mezera  ",
  "ŽOFIE",
  "ondřej",
  "Анастасия",
  "محمد",
  "小明",
  "Zoë 😀",
  "<b>Tučně</b>",
  "<script>alert(1)</script>",
  "Uvozovky \"dvojité\" a 'jednoduché'",
]
export const EXTREME_LAST_NAMES = [
  exactly("Přeslavný-Bohumilovič ", LIMITS.personName).trim(),
  "Novák-Svobodová",
  "von der Lipová-Ždárská",
  "Ö",
  "Řezáč",
  "  Okraj ",
  "DVOŘÁK",
  "dvořák",
  "Иванова-Петрова",
  "الحسن",
  "王",
  "O'Brien 🎉",
  "<i>Šikmě</i>",
  "&amp; &lt;tag&gt;",
  '"; DROP TABLE application; --',
]

export function ordinaryName(rng: Rng): { firstName: string; lastName: string } {
  return { firstName: rng.pick(FIRST), lastName: rng.pick(LAST) }
}

/** Mixes ordinary and extreme names; every `extremeEvery`-th person gets an extreme one. */
export function personName(
  rng: Rng,
  index: number,
  extremeEvery = 7,
): { firstName: string; lastName: string } {
  if (index % extremeEvery === 0) {
    const i = Math.floor(index / extremeEvery)
    return {
      firstName: EXTREME_FIRST_NAMES[i % EXTREME_FIRST_NAMES.length],
      lastName: EXTREME_LAST_NAMES[(i * 3 + 1) % EXTREME_LAST_NAMES.length],
    }
  }
  return ordinaryName(rng)
}

/** Local part padded so the whole address is exactly 254 characters (a valid maximum). */
export function longEmail(prefix: string): string {
  const domain = "dlouha-domena-pro-test.example.com"
  const local = fit(exactly(`${prefix}.`, 64), 64).replace(/\.$/, "x")
  // The padding is split into labels: one label of a domain may have 63 characters at most.
  const length = 254 - local.length - domain.length - 2
  const labels = exactly(`${"a".repeat(49)}.`, length).replace(/\.$/, "a")
  return `${local}@${labels}.${domain}`
}

export const PHONES: (string | null)[] = [
  "+420 777 123 456",
  "777123456",
  "+420777123456",
  "00420 777-123-456",
  "(+420) 777 123 456",
  "+49 30 123456",
  "+1 (212) 555-0100",
  "+420 777 123 456 ext. 12",
  null,
  "+420 000 000 000",
]

export const MEAL_OPTION_NAMES = [
  "Vegetariánská",
  "Veganská",
  "Bezlepková",
  "Bez laktózy",
  "Bez ořechů",
  "Halal",
  "Košer",
  "Bez vajec",
  "Bez ryb",
  "Bez soje",
  exactly(
    "Velmi dlouhá varianta stravování s podrobným popisem, co vše se nesmí. ",
    LIMITS.mealOption,
  ),
  "Varianta 😀 s emoji",
  "<b>HTML</b> varianta",
]

export const ALLERGY_TEXTS: (string | null)[] = [
  null,
  "Arašídy",
  "Alergie na mléko, vejce, ořechy a pyl břízy",
  exactly(
    "Alergie na arašídy, lískové ořechy, mák, sezam, hořčici, celer a korýše. ",
    LIMITS.allergies,
  ),
  '<b>Pozor</b> "ořechy" & <script>alert(1)</script>',
  "Celiakie 🌾 — i stopy lepku",
  null,
]

export function healthNote(index: number): string {
  if (index % 5 === 0)
    return exactly("Astma, kontrolovaná inhalátorem, při námaze pauza. ", LIMITS.health)
  return "Diabetes 1. typu, pravidelné měření glykemie a svačiny."
}

export const EVENT_NAMES = {
  long: exactly(
    "Mezinárodní letní tábor mladých přátel přírody a dobrodružství ",
    LIMITS.eventName,
  ),
  emoji: "Letní kemp 🏕️ 2027 — «Дружба» / 友谊 / صداقة",
  html: '<b>Tučný</b> kemp "Hvězdy" <script>alert(1)</script>',
  spaces: "   Kemp s mezerami   ",
}

export const LONG_DESCRIPTION = exactly(
  "Popis akce s velmi dlouhým textem, který testuje zalamování řádků, odstavce a ořezání v seznamech i na veřejné stránce. ",
  LIMITS.eventDescription,
)
