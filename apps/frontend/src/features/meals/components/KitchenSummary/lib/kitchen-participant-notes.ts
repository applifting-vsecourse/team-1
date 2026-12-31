import type { KitchenTerm } from "@/features/meals/api/meals"

/** Keep all the kitchen's notes for the same application together, also for namesakes. */
export function getKitchenParticipantNotes(term: KitchenTerm, stays: KitchenTerm["stays"] = []) {
  const people = new Map<
    string,
    {
      applicationId: string
      firstName: string
      lastName: string
      email: string
      phone: string | null
      allergies?: string
      specialRequest?: string
      lateArrival?: string | null
      earlyDeparture?: string | null
    }
  >()
  for (const entry of [...term.allergies, ...term.specialRequests, ...stays]) {
    people.set(entry.applicationId, { ...people.get(entry.applicationId), ...entry })
  }
  return Array.from(people.values())
}
