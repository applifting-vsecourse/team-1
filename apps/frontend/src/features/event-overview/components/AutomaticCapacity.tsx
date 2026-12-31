import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

import type { TermOccupancy } from "@/features/event-overview/api/occupancy"

// Figma: Automatické vyhodnocení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK?node-id=19088-23988 (shared capacity 19088-24704)
export function AutomaticCapacity({ term }: { term: TermOccupancy }) {
  const { t } = useTranslation("eventOverview")
  const groups = term.byGender
  // Only a full pool needs explaining; otherwise the numbers in the title say it all.
  const description = groups
    ? groups.FEMALE.free <= 0 && groups.MALE.free > 0
      ? "womenFull"
      : groups.MALE.free <= 0 && groups.FEMALE.free > 0
        ? "menFull"
        : null
    : term.free <= 0
      ? "sharedFull"
      : null
  return (
    <Alert>
      <AlertTitle>
        {groups
          ? t("automaticCapacity.genderTitle", {
              women: groups.FEMALE.confirmed,
              womenBeds: groups.FEMALE.capacity,
              men: groups.MALE.confirmed,
              menBeds: groups.MALE.capacity,
            })
          : t("automaticCapacity.sharedTitle", {
              confirmed: term.confirmed,
              beds: term.capacity,
              count: term.capacity,
            })}
      </AlertTitle>
      {description && <AlertDescription>{t(`automaticCapacity.${description}`)}</AlertDescription>}
    </Alert>
  )
}
