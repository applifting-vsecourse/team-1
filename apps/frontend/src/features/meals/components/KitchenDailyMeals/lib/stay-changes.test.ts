import { describe, expect, it } from "vitest"

import { stayChangesOf } from "@/features/meals/components/KitchenDailyMeals/lib/stay-changes"

const person = (lastName: string, lateArrival: string | null) => ({
  applicationId: lastName,
  firstName: "Jan",
  lastName,
  email: "jan@example.com",
  phone: null,
  lateArrival,
  earlyDeparture: null,
})

describe("stayChangesOf", () => {
  const stays = [
    person("Zeman", "2027-07-02T10:00"),
    person("Nový", null),
    person("Čech", "2027-07-02T10:00"),
    person("Adam", "2027-07-03T08:00"),
  ]

  it("orders those with a change by time and then by Czech surname", () => {
    expect(stayChangesOf(stays, "lateArrival").map((entry) => entry.lastName)).toEqual([
      "Čech",
      "Zeman",
      "Adam",
    ])
  })

  it("is empty when nobody has the change", () => {
    expect(stayChangesOf(stays, "earlyDeparture")).toEqual([])
  })
})
