export const MEAL_NAME_MAX_LENGTH = 100
export const MEAL_TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/

export type ScheduledMeal = { id: string; name: string | null; time: string }
export type MealChange =
  { kind: "save"; id?: string; name: string | null; time: string } | { kind: "delete"; id: string }

export type TermMealBounds = { firstMealId: string | null; lastMealId: string | null }
export type MealScheduleTerm = TermMealBounds & {
  termId: string
  name: string | null
  startsOn: string
  endsOn: string
}
export type MealSchedule = {
  meals: ScheduledMeal[]
  defaultMealId: string | null
  terms: MealScheduleTerm[]
}

export function orderedMeals(meals: ScheduledMeal[]): ScheduledMeal[] {
  return [...meals].sort((a, b) => a.time.localeCompare(b.time))
}

function distanceFromNoon({ time }: ScheduledMeal): number {
  return Math.abs(Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) - 12 * 60)
}

/** A named lunch takes precedence over distance. Equal distances favor the earlier meal. */
export function defaultTermMeal(meals: ScheduledMeal[]): ScheduledMeal | undefined {
  const ordered = orderedMeals(meals)
  return (
    ordered.find(({ id, name }) =>
      name === null ? id === "lunch" : ["oběd", "lunch"].includes(name.toLowerCase()),
    ) ??
    ordered.reduce<ScheduledMeal | undefined>(
      (closest, meal) =>
        !closest || distanceFromNoon(meal) < distanceFromNoon(closest) ? meal : closest,
      undefined,
    )
  )
}

export function isValidMealInterval(
  meals: ScheduledMeal[],
  { firstMealId, lastMealId }: TermMealBounds,
  isSameDay: boolean,
): boolean {
  const fallback = defaultTermMeal(meals)
  const first = firstMealId === null ? fallback : meals.find(({ id }) => id === firstMealId)
  const last = lastMealId === null ? fallback : meals.find(({ id }) => id === lastMealId)
  if ((!first && firstMealId !== null) || (!last && lastMealId !== null)) return false
  return !isSameDay || !first || !last || first.time <= last.time
}

export function planMealChange(
  meals: ScheduledMeal[],
  change: MealChange,
  newId: () => string,
): { kind: "ok"; meals: ScheduledMeal[] } | { kind: "missing" } | { kind: "invalid" } {
  const existing = meals.find(({ id }) => id === change.id)
  if (change.id && !existing) return { kind: "missing" }
  if (change.kind === "delete") {
    return { kind: "ok", meals: meals.filter(({ id }) => id !== change.id) }
  }
  const name = change.name === null ? existing?.name : change.name.trim()
  if (name === undefined || name === "") return { kind: "invalid" }
  const meal = { id: existing?.id ?? newId(), name, time: change.time }
  const next = existing
    ? meals.map((entry) => (entry.id === meal.id ? meal : entry))
    : [...meals, meal]
  return { kind: "ok", meals: next }
}
