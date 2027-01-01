import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

import type { UnassignedParticipant } from "@/features/events/api/room-assignments"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"
import { participantName } from "@/features/events/lib/room-assignment-labels"

import { BirthYear } from "./BirthYear"

/** The confirmed people nobody has put in a room yet: name, gender and status, year of birth. */
export function WithoutRoomCard({ people }: { people: UnassignedParticipant[] }) {
  const { t } = useTranslation("events")
  const { genderLabel, statusLabel } = useAssignmentLabels()
  return (
    <section className="hidden flex-col overflow-hidden rounded-xl border border-border bg-card print:flex print:break-inside-avoid print:overflow-visible print:rounded-none print:border-black">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3 print:border-black print:px-2">
        <h3 className="font-semibold">{t("roomOverview.unassignedTitle")}</h3>
        <Badge
          variant="secondary"
          className="print:hidden"
        >
          {people.length}
        </Badge>
        <span className="hidden font-semibold print:inline">· {people.length}</span>
      </div>
      <ul className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2 print:gap-2 print:p-2">
        {people.map((person) => (
          <li
            key={person.applicationTermId}
            className="flex items-start justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2.5 print:break-inside-avoid print:rounded-none print:border-black/30"
          >
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-medium break-words">{participantName(person)}</span>
              <span className="text-sm text-muted-foreground print:hidden">
                {genderLabel(person.gender)} · {statusLabel(person.status)}
              </span>
            </span>
            <BirthYear year={person.birthYear} />
          </li>
        ))}
      </ul>
    </section>
  )
}
