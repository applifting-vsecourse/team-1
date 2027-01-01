import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { TableCell, TableRow } from "@/components/ui/table"
import { useApplicationListLink } from "@/lib/application-detail-link"

import type { KitchenTerm } from "@/features/meals/api/meals"
import { KitchenSection } from "@/features/meals/components/KitchenSummary/KitchenSection"
import { KitchenTable } from "@/features/meals/components/KitchenSummary/KitchenTable"

export function SpecialRequestsSection({ eventId, term }: { eventId: string; term: KitchenTerm }) {
  const { t } = useTranslation("meals")
  const detailLink = useApplicationListLink(eventId, "meals", "meals")

  return (
    <KitchenSection
      title={t("kitchen.specialRequestsTitle")}
      isSensitive
      count={term.specialRequests.length}
    >
      <KitchenTable head={[t("kitchen.nameColumn"), t("kitchen.requestColumn")]}>
        {term.specialRequests.map((entry) => (
          <TableRow key={entry.applicationId}>
            <TableCell className="wrap-anywhere whitespace-normal">
              <Link
                {...detailLink(entry.applicationId)}
                className="text-link underline print:text-black"
              >
                {entry.firstName} {entry.lastName}
              </Link>
            </TableCell>
            <TableCell className="wrap-anywhere whitespace-pre-line">
              {entry.specialRequest}
            </TableCell>
          </TableRow>
        ))}
      </KitchenTable>
    </KitchenSection>
  )
}
