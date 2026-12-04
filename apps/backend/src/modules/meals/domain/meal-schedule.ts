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
  return (
    meals.find(({ id, name }) =>
      name === null ? id === "lunch" : ["oběd", "lunch"].includes(name.toLowerCase()),
    ) ??
    orderedMeals(meals).reduce<ScheduledMeal | undefined>(
      (closest, meal) =>
        !closest || distanceFromNoon(meal) < distanceFromNoon(closest) ? meal : closest,
      undefined,
    )
  )
}
