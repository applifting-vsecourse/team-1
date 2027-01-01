import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { CARD_GRID_WIDE } from "@/components/molecules/CardGrid"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useApplicationListLink } from "@/lib/application-detail-link"
import { cn } from "@/lib/utils"

import type { KitchenTerm } from "@/features/meals/api/meals"
import { KitchenSection } from "@/features/meals/components/KitchenSummary/KitchenSection"
import { getKitchenParticipantNotes } from "@/features/meals/components/KitchenSummary/lib/kitchen-participant-notes"

// Figma v2: US-143 souhrn pro kuchyni · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24969-10806 (mobile 24969-12256).
export function ParticipantNotes({ eventId, term }: { eventId: string; term: KitchenTerm }) {
  const { t } = useTranslation("meals")
  const people = getKitchenParticipantNotes(term)
  const team = term.team ?? []
  const detailLink = useApplicationListLink(eventId, "meals", "meals")
  return (
    <KitchenSection
      title={t("kitchen.participantNotesTitle")}
      isSensitive
      className={cn(CARD_GRID_WIDE, people.length + team.length === 0 && "print:hidden")}
    >
      {people.length + team.length > 0 && (
        <Table aria-label={t("kitchen.participantNotesTitle")}>
          <TableHeader className="max-sm:sr-only">
            <TableRow>
              <TableHead>{t("kitchen.personDiet")}</TableHead>
              <TableHead>{t("kitchen.notes")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {people.map((person) => (
              <TableRow
                key={person.applicationId}
                className="max-sm:flex max-sm:flex-col max-sm:border-0"
              >
                <TableCell className="relative align-top font-medium wrap-anywhere whitespace-normal max-sm:text-lg">
                  <Link
                    {...detailLink(person.applicationId)}
                    className="text-link underline after:absolute after:inset-0 print:text-black"
                  >
                    {person.firstName} {person.lastName}
                  </Link>
                </TableCell>
                <TableCell className="space-y-1 text-sm wrap-anywhere whitespace-pre-line text-muted-foreground">
                  {person.allergies && <p>{person.allergies}</p>}
                  {person.specialRequest && <p>{person.specialRequest}</p>}
                </TableCell>
              </TableRow>
            ))}
            {team.map((member) => (
              <TableRow
                key={member.id}
                className="max-sm:flex max-sm:flex-col max-sm:border-0"
              >
                <TableCell className="align-top font-medium wrap-anywhere whitespace-normal max-sm:text-lg">
                  {member.name}
                  <Badge
                    variant="secondary"
                    className="ml-2 align-middle"
                  >
                    {t("kitchen.teamBadge")}
                  </Badge>
                </TableCell>
                <TableCell className="space-y-1 text-sm wrap-anywhere whitespace-pre-line text-muted-foreground">
                  {term.options
                    .filter((option) => member.optionIds.includes(option.id))
                    .map((option) => (
                      <p key={option.id}>{option.name}</p>
                    ))}
                  {member.allergies && <p>{member.allergies}</p>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </KitchenSection>
  )
}
