import { useState } from "react"

import {
  defaultGroupSelection,
  selectedDestinations,
  type GroupTerm,
} from "@/features/events/lib/room-group-selection"

export function useRoomGroupSteps(terms: GroupTerm[]) {
  const [checked, setChecked] = useState(() => new Set(defaultGroupSelection(terms)))
  const [selectedTerms, setSelectedTerms] = useState(
    () =>
      new Set(
        terms
          .filter((term) => term.room && term.people.some((person) => checked.has(person.id)))
          .map((term) => term.termId),
      ),
  )
  const [isChoosingPeople, setChoosingPeople] = useState(false)
  const shownTerms = terms.filter((term) => selectedTerms.has(term.termId))
  // Keep each person's choice when returning to the term list, but never submit excluded terms.
  const destinations = selectedDestinations(shownTerms, checked)
  const toggleTerm = (termId: string, isSelected: boolean) => {
    setSelectedTerms((previous) => {
      const next = new Set(previous)
      if (isSelected) next.add(termId)
      else next.delete(termId)
      return next
    })
  }
  const togglePerson = (id: string, isChecked: boolean) => {
    setChecked((previous) => {
      const next = new Set(previous)
      if (isChecked) next.add(id)
      else next.delete(id)
      return next
    })
  }
  return {
    isChoosingPeople,
    destinations,
    checked,
    selectedTerms,
    terms: isChoosingPeople ? shownTerms : terms,
    toggleTerm,
    togglePerson,
    choosePeople: () => setChoosingPeople(true),
    chooseTerms: () => setChoosingPeople(false),
  }
}
export type RoomGroupSteps = ReturnType<typeof useRoomGroupSteps>
