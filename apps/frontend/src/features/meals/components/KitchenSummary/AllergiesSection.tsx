import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { TableCell, TableRow } from "@/components/ui/table"
import { useApplicationListLink } from "@/lib/application-detail-link"

import type { KitchenTerm } from "@/features/meals/api/meals"
import { KitchenSection } from "@/features/meals/components/KitchenSummary/KitchenSection"
import { KitchenTable } from "@/features/meals/components/KitchenSummary/KitchenTable"

export function AllergiesSection({ eventId, term }: { eventId: string; term: KitchenTerm }) {
  const { t } = useTranslation("meals")
  const teamAllergies = term.team?.filter(({ allergies }) => allergies !== null) ?? []
  const detailLink = useApplicationListLink(eventId, "meals", "meals")

  return (
    <KitchenSection
      title={t("kitchen.allergiesTitle")}
      isSensitive
      count={term.allergies.length + teamAllergies.length}
    >
      {term.allergies.length + teamAllergies.length > 0 ? (
        <KitchenTable head={[t("kitchen.nameColumn"), t("kitchen.allergiesColumn")]}>
          {term.allergies.map((entry) => (
            <TableRow key={entry.applicationId}>
              <TableCell className="wrap-anywhere whitespace-normal">
                <Link
                  {...detailLink(entry.applicationId)}
                  className="text-link underline print:text-black"
                >
                  {entry.firstName} {entry.lastName}
                </Link>
              </TableCell>
              <TableCell className="wrap-anywhere whitespace-pre-line">{entry.allergies}</TableCell>
            </TableRow>
          ))}
          {teamAllergies.map((member) => (
            <TableRow key={member.id}>
              <TableCell className="wrap-anywhere whitespace-normal">
                {member.name}
                <Badge
                  variant="secondary"
                  className="ml-2 align-middle"
                >
                  {t("kitchen.teamBadge")}
                </Badge>
              </TableCell>
              <TableCell className="wrap-anywhere whitespace-pre-line">
                {member.allergies}
              </TableCell>
            </TableRow>
          ))}
        </KitchenTable>
      ) : null}
    </KitchenSection>
  )
}
