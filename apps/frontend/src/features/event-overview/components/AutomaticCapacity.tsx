import { Info } from "lucide-react"
import { useTranslation } from "react-i18next"

import { TouchHelpTooltip } from "@/components/molecules/TouchHelpTooltip"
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
  // The team's beds count as occupied (D-372), as `free` already does.
  const taken = (figures: { confirmed: number; team?: number }) =>
    figures.confirmed + (figures.team ?? 0)
  // With both pools full nothing differs by gender: the sentence waits behind the numbers.
  const bothFull =
    groups && groups.FEMALE.free <= 0 && groups.MALE.free <= 0
      ? t("automaticCapacity.sharedFull")
      : null
  return (
    <Alert>
      <AlertTitle className="line-clamp-none">
        {groups
          ? t("automaticCapacity.genderTitle", {
              women: taken(groups.FEMALE),
              womenBeds: groups.FEMALE.capacity,
              men: taken(groups.MALE),
              menBeds: groups.MALE.capacity,
            })
          : t("automaticCapacity.sharedTitle", {
              confirmed: taken(term),
              beds: term.capacity,
              count: term.capacity,
            })}
        {bothFull && (
          <TouchHelpTooltip
            icon={<Info aria-hidden />}
            label={bothFull}
            text={bothFull}
            className="-my-1.5 ml-1 align-middle text-muted-foreground"
          />
        )}
      </AlertTitle>
      {description && <AlertDescription>{t(`automaticCapacity.${description}`)}</AlertDescription>}
    </Alert>
  )
}
