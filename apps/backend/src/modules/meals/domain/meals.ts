import {
  defaultTermMeal,
  orderedMeals,
  ScheduledMeal,
  TermMealBounds,
} from "@/modules/meals/domain/meal-schedule"
import { isoDate } from "@/shared/utils/iso-date"

export const MEAL_OPTION_NAME_MAX_LENGTH = 100
export const MEAL_OPTIONS_MAX = 20
export const ALLERGIES_MAX_LENGTH = 1000
export const SPECIAL_REQUEST_MAX_LENGTH = 1000

/** Offered by every new event until the organizer changes the list. */
export const DEFAULT_MEAL_OPTION_NAMES = ["Vegetariánská", "Bezlepková"]

export type MealOption = { id: string; name: string }

/** An option the organizer saves: an existing one keeps its `id`, a new one has none. */
export type MealOptionInput = { id?: string; name: string }

export type OptionsDecision =
  { kind: "ok"; options: { id?: string; name: string }[] } | { kind: "invalid" }

/** The organizer's list is replaced as a whole: names are trimmed, blank or repeated ones are refused. */
export function decideOptions(inputs: MealOptionInput[]): OptionsDecision {
  if (inputs.length > MEAL_OPTIONS_MAX) return { kind: "invalid" }
  const options = inputs.map((input) => ({ id: input.id, name: input.name.trim() }))
  const seen = new Set<string>()
  for (const option of options) {
    const key = option.name.toLocaleLowerCase()
    if (option.name === "" || option.name.length > MEAL_OPTION_NAME_MAX_LENGTH || seen.has(key)) {
      return { kind: "invalid" }
    }
    seen.add(key)
  }
  return { kind: "ok", options }
}

export function planMealOptionReplacement(
  existing: MealOption[],
  desired: MealOptionInput[],
): { options: MealOptionInput[]; removedIds: string[]; changedIds: string[] } {
  const existingIds = new Set(existing.map(({ id }) => id))
  const options = desired.map(({ id, name }) => ({
    id: id && existingIds.has(id) ? id : undefined,
    name,
  }))
  const namesById = new Map(options.flatMap(({ id, name }) => (id ? [[id, name] as const] : [])))
  const removedIds = [...existingIds].filter((id) => !namesById.has(id))
  const changedIds = existing
    .filter(({ id, name }) => namesById.get(id) !== name)
    .map(({ id }) => id)
  return { options, removedIds, changedIds }
}

export type MealSelectionScope = { userId: string } | { organizationId: string; eventId: string }

export type SelectionInput = {
  optionIds: string[]
  allergies: string
  specialRequest: string
  /** The participant confirms having no restriction (US-150); only valid with nothing entered. */
  noRestrictions?: boolean
}

export type SelectionDecision =
  | {
      kind: "ok"
      optionIds: string[]
      allergies: string | null
      specialRequest: string | null
      /** Stays set only while nothing is entered: a later restriction cancels the confirmation. */
      noRestrictions: boolean
    }
  | { kind: "invalid" }

/** The participant ticks only options of the application's event; an empty text clears the allergies. */
export function decideSelection(input: SelectionInput, available: MealOption[]): SelectionDecision {
  const allowed = new Set(available.map((option) => option.id))
  const optionIds = [...new Set(input.optionIds)]
  if (optionIds.some((id) => !allowed.has(id))) return { kind: "invalid" }
  const allergies = input.allergies.trim()
  const specialRequest = input.specialRequest.trim()
  if (allergies.length > ALLERGIES_MAX_LENGTH) return { kind: "invalid" }
  if (specialRequest.length > SPECIAL_REQUEST_MAX_LENGTH) return { kind: "invalid" }
  const hasRestriction = optionIds.length > 0 || allergies !== "" || specialRequest !== ""
  // Confirming "no restriction" together with an entered restriction contradicts itself.
  if (input.noRestrictions === true && hasRestriction) return { kind: "invalid" }
  return {
    kind: "ok",
    optionIds,
    allergies: allergies === "" ? null : allergies,
    specialRequest: specialRequest === "" ? null : specialRequest,
    noRestrictions: input.noRestrictions === true,
  }
}

export type OwnMeals = {
  applicationId: string
  eventName: string
  firstName: string
  lastName: string
  options: MealOption[]
  selectedOptionIds: string[]
  allergies: string | null
  specialRequest: string | null
  /** The participant confirmed having no meal restriction (US-150). */
  noRestrictions: boolean
  /** Until the last term that is not cancelled is over (D-192); the same for both roles. */
  editable: boolean
}

export type OrganizerMeals = OwnMeals

export const MEAL_ROSTER_FILTERS = ["all", "missing", "none", "restricted"] as const
export type MealRosterFilter = (typeof MEAL_ROSTER_FILTERS)[number]
export type MealState = Exclude<MealRosterFilter, "all">

export function mealState(person: OwnMeals): MealState {
  if (person.noRestrictions) return "none"
  return person.selectedOptionIds.length || person.allergies || person.specialRequest
    ? "restricted"
    : "missing"
}

export type MealRosterRow = Pick<OrganizerMeals, "applicationId" | "firstName" | "lastName"> & {
  state: MealState
  restrictions: string[]
}

export type MealRoster = {
  rows: MealRosterRow[]
  counts: Record<MealRosterFilter, number>
}

export function mealRoster(
  people: OrganizerMeals[],
  query: string,
  filter: MealRosterFilter,
): MealRoster {
  const search = query.trim().toLowerCase()
  const counts = { all: people.length, none: 0, missing: 0, restricted: 0 }
  const rows: MealRosterRow[] = []
  for (const person of people) {
    const state = mealState(person)
    counts[state]++
    const { applicationId, firstName, lastName } = person
    if (filter !== "all" && state !== filter) continue
    if (!`${firstName} ${lastName}`.toLowerCase().includes(search)) continue
    const restrictions = person.options
      .filter(({ id }) => person.selectedOptionIds.includes(id))
      .map(({ name }) => name)
    rows.push({ applicationId, firstName, lastName, state, restrictions })
  }
  return { rows, counts }
}

type KitchenContact = {
  applicationId: string
  firstName: string
  lastName: string
  email: string
  phone: string | null
}

export type KitchenPerson = KitchenContact & {
  optionIds: string[]
  allergies: string | null
  specialRequest: string | null
  /** The participant confirmed having no meal restriction (US-150). */
  noRestrictions: boolean
  /** Later arrival / earlier departure, Prague wall time `yyyy-MM-ddTHH:mm` (US-143). */
  lateArrival: string | null
  earlyDeparture: string | null
  /**
   * A member of the organizing team: counted for the kitchen like a participant, but never
   * named in the lists of allergies and requests, whose viewing is logged per application.
   * Its viewing is logged per member: `teamMemberId` is the member's id, `applicationId` only a unique key.
   */
  isTeam?: boolean
  teamMemberId?: string
}

/** Something entered or "no restriction" confirmed — the participant has dealt with the step. */
export function isMealsDecided(person: {
  optionIds: string[]
  allergies: string | null
  specialRequest: string | null
  noRestrictions: boolean
}): boolean {
  return (
    person.noRestrictions ||
    person.optionIds.length > 0 ||
    person.allergies !== null ||
    person.specialRequest !== null
  )
}

export type KitchenTermInput = TermMealBounds & {
  termId: string
  name: string | null
  startsOn: Date
  endsOn: Date
  /** Applications confirmed in the term. */
  people: KitchenPerson[]
}

type MealCounts = { counts: Record<string, number> }

/** Participants who tick exactly this set of options (empty = regular meal), counted per meal. */
export type MealCombinationCounts = MealCounts & { optionIds: string[] }

type DailyMeals = MealCounts & {
  date: string
  /** Every diner is in exactly one combination, so the counts sum to the day's totals. */
  combinations: MealCombinationCounts[]
}

export type KitchenTermSummary = {
  termId: string
  name: string | null
  startsOn: Date
  endsOn: Date
  meals: ScheduledMeal[]
  dailyMeals: DailyMeals[]
  total: number
  confirmedParticipants: number
  /** Diners without any ticked restriction. */
  regular: number
  /** Diners may tick several options, so the counts can overlap. */
  options: (MealOption & { count: number })[]
  allergies: (KitchenContact & { allergies: string })[]
  specialRequests: (KitchenContact & { specialRequest: string })[]
  /** Members of the organizing team with a restriction; `id` is the member's id (viewing is logged per member). */
  team: { id: string; name: string; optionIds: string[]; allergies: string | null }[]
  /** Participants who give a later arrival or an earlier departure (US-143). */
  stays: (KitchenContact & { lateArrival: string | null; earlyDeparture: string | null })[]
}

/** The applications a term of the summary names with their restrictions: the ones its viewing, printing or export concerns. */
export function namedApplicationIds(term: KitchenTermSummary): string[] {
  return [
    ...new Set([...term.allergies, ...term.specialRequests].map((entry) => entry.applicationId)),
  ]
}

/** The members of the organizing team a term of the summary names with their restrictions. */
export function namedTeamMemberIds(term: KitchenTermSummary): string[] {
  return term.team.map((member) => member.id)
}

/** Counts for the kitchen per term — the one place that computes them. */
export function kitchenSummary(
  terms: KitchenTermInput[],
  options: MealOption[],
  schedule: ScheduledMeal[],
  namedTermId: string | null = terms[0]?.termId ?? null,
): KitchenTermSummary[] {
  const meals = orderedMeals(schedule)
  return terms.map((term) => ({
    termId: term.termId,
    name: term.name,
    startsOn: term.startsOn,
    endsOn: term.endsOn,
    meals,
    dailyMeals: countDailyMeals(term, options, meals),
    total: term.people.length,
    confirmedParticipants: term.people.filter((person) => !person.isTeam).length,
    regular: term.people.filter((person) => person.optionIds.length === 0).length,
    options: options.map((option) => ({
      ...option,
      count: term.people.filter((person) => person.optionIds.includes(option.id)).length,
    })),
    // Names with their restrictions go out only for the one term on screen: viewing them is logged per application.
    allergies:
      term.termId !== namedTermId
        ? []
        : term.people
            .flatMap((person) =>
              person.allergies === null || person.isTeam
                ? []
                : [{ ...identify(person), allergies: person.allergies }],
            )
            .sort(byName),
    specialRequests:
      term.termId !== namedTermId
        ? []
        : term.people
            .flatMap((person) =>
              person.specialRequest === null || person.isTeam
                ? []
                : [{ ...identify(person), specialRequest: person.specialRequest }],
            )
            .sort(byName),
    team:
      term.termId !== namedTermId
        ? []
        : term.people
            .filter(
              (person) =>
                person.isTeam && (person.optionIds.length > 0 || person.allergies !== null),
            )
            .map((person) => ({
              id: person.teamMemberId ?? person.applicationId,
              name: person.firstName,
              optionIds: person.optionIds,
              allergies: person.allergies,
            }))
            .sort((a, b) => a.name.localeCompare(b.name, "cs")),
    stays:
      namedTermId === null
        ? []
        : term.people
            .flatMap((person) =>
              person.lateArrival === null && person.earlyDeparture === null
                ? []
                : [
                    {
                      ...identify(person),
                      lateArrival: person.lateArrival,
                      earlyDeparture: person.earlyDeparture,
                    },
                  ],
            )
            .sort(byName),
  }))
}

function countDailyMeals(
  { startsOn, endsOn, people, firstMealId, lastMealId }: KitchenTermInput,
  options: MealOption[],
  meals: ScheduledMeal[],
): DailyMeals[] {
  const firstDay = isoDate(startsOn)
  const lastDay = isoDate(endsOn)
  const defaultTime = defaultTermMeal(meals)?.time
  const firstTime = meals.find(({ id }) => id === firstMealId)?.time
  const lastTime = meals.find(({ id }) => id === lastMealId)?.time
  const firstMeal = `${firstDay}T${firstTime ?? defaultTime}`
  const lastMeal = `${lastDay}T${lastTime ?? defaultTime}`
  const order = new Map(options.map((option, index) => [option.id, index]))
  const stays = people.map(({ lateArrival, earlyDeparture, optionIds }) => ({
    from: lateArrival && (!firstTime || lateArrival > firstMeal) ? lateArrival : firstMeal,
    until: earlyDeparture && (!lastTime || earlyDeparture < lastMeal) ? earlyDeparture : lastMeal,
    // The combination: ticked options of the event in the event's order (deleted ones are gone).
    combination: optionIds
      .filter((id) => order.has(id))
      .sort((a, b) => order.get(a)! - order.get(b)!),
  }))
  // Only combinations somebody in the term has; regular meal first, then fewer options first.
  const combinations = [
    ...new Map(stays.map((s) => [s.combination.join(), s.combination])).values(),
  ].sort(
    (a, b) =>
      a.length - b.length ||
      compareLists(
        a.map((id) => order.get(id)!),
        b.map((id) => order.get(id)!),
      ),
  )
  const days: DailyMeals[] = []

  for (const day = new Date(startsOn); day <= endsOn; day.setUTCDate(day.getUTCDate() + 1)) {
    const date = isoDate(day)
    // Dates are calendar days and stays are Prague wall times in sortable ISO format.
    const present = (time: string) => {
      const meal = `${date}T${time}`
      return stays.filter(({ from, until }) => from <= meal && meal <= until)
    }
    const presentByMeal = meals.map(({ id, time }) => ({ id, people: present(time) }))
    days.push({
      date,
      counts: Object.fromEntries(presentByMeal.map(({ id, people }) => [id, people.length])),
      combinations: combinations
        .map((optionIds) => ({
          optionIds,
          counts: Object.fromEntries(
            presentByMeal.map(({ id, people }) => [
              id,
              people.filter(({ combination }) => combination.join() === optionIds.join()).length,
            ]),
          ),
        }))
        .filter(({ counts }) => Object.values(counts).some((count) => count > 0)),
    })
  }
  return days
}

function compareLists(a: number[], b: number[]) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i]! - b[i]!
  return 0
}

function identify({
  applicationId,
  firstName,
  lastName,
  email,
  phone,
}: KitchenPerson): KitchenContact {
  return { applicationId, firstName, lastName, email, phone }
}

function byName(
  a: { firstName: string; lastName: string },
  b: { firstName: string; lastName: string },
) {
  return a.lastName.localeCompare(b.lastName, "cs") || a.firstName.localeCompare(b.firstName, "cs")
}
