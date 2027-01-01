import type { KitchenTerm } from "@/features/meals/api/meals"

type Stay = KitchenTerm["stays"][number]

/** Those who arrive late (or leave early), by the time and then by name. */
export function stayChangesOf(stays: Stay[], field: "lateArrival" | "earlyDeparture") {
  return stays
    .flatMap((person) => {
      const wallTime = person[field]
      return wallTime ? [{ ...person, wallTime }] : []
    })
    .sort(
      (a, b) =>
        a.wallTime.localeCompare(b.wallTime) ||
        a.lastName.localeCompare(b.lastName, "cs") ||
        a.firstName.localeCompare(b.firstName, "cs"),
    )
}
