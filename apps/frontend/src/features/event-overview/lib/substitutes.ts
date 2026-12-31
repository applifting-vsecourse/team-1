import type { Substitute, SubstituteList } from "@/features/event-overview/api/substitutes"

export type SubstituteTerm = { id: string; startsOn: string; endsOn: string }
/** The bed is taken meanwhile: what the "bed already taken" screen needs to say. */
export type SubstituteTaken = { name: string; range: string; beds: string }

/** The bed a substitute waits for, as the translation keys name it. */
export type BedKind = "Male" | "Female" | "Shared"
export const bedKind = (list: SubstituteList, gender: Substitute["gender"]): BedKind =>
  list.roomMode === "SHARED" ? "Shared" : gender === "MALE" ? "Male" : "Female"

export const substituteName = (item: Substitute) => `${item.firstName} ${item.lastName}`

/** The queues of a term. Men and women wait for different beds; shared rooms use one queue. */
export function substituteQueues(
  list: SubstituteList,
): { kind: BedKind; freeBeds: number; items: Substitute[] }[] {
  if (list.roomMode === "SHARED") {
    return [{ kind: "Shared", freeBeds: list.freeBeds.MALE, items: list.items }]
  }
  return (["MALE", "FEMALE"] as const)
    .map((gender) => ({
      kind: bedKind(list, gender),
      freeBeds: list.freeBeds[gender],
      items: list.items.filter((item) => item.gender === gender),
    }))
    .filter((queue) => queue.items.length > 0)
}
