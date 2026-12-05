import { defaultTermMeal, isValidMealInterval, planMealChange } from "./meal-schedule"

const breakfast = { id: "breakfast", name: null, time: "08:00" }
const lunch = { id: "lunch", name: null, time: "12:00" }
const dinner = { id: "dinner", name: null, time: "18:00" }

describe("meal schedule", () => {
  it("uses the scheduled lunch even if its time has changed", () => {
    const lateLunch = { ...lunch, time: "14:30" }
    const brunch = { id: "brunch", name: "Brunch", time: "11:30" }
    expect(defaultTermMeal([brunch, lateLunch])).toEqual(lateLunch)
  })

  it("uses the nearest to noon without lunch, picking the earlier meal if tied", () => {
    const snack = { id: "snack", name: "Snack", time: "16:00" }
    expect(defaultTermMeal([dinner, snack, breakfast])).toEqual(breakfast)
  })

  it("keeps the existing id and localized label when moving a built-in meal", () => {
    expect(
      planMealChange(
        [breakfast],
        { kind: "save", id: breakfast.id, name: null, time: "07:30" },
        () => "unused",
      ),
    ).toEqual({
      kind: "ok",
      meals: [{ ...breakfast, time: "07:30" }],
    })
  })

  it("refuses reversed meal times within a single-day term", () => {
    const meals = [breakfast, lunch, dinner]
    const bounds = { firstMealId: "dinner", lastMealId: null }
    expect(isValidMealInterval(meals, bounds, true)).toBe(false)
    expect(isValidMealInterval(meals, bounds, false)).toBe(true)
  })
})
