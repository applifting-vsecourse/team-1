import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { SectionActions, sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"

export function PaymentsActions({
  eventId,
  spreadsheet,
}: {
  eventId: string
  spreadsheet: { button: ReactNode; menuItem: ReactNode }
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <SectionActions
      secondary={
        <>
          {spreadsheet.button}
          <Button
            asChild
            variant="outline"
            size="lg"
          >
            <Link
              to={ROUTES.organizer.eventCancellationTerms}
              params={{ eventId }}
            >
              {t("paymentsOverview.cancellationTerms")}
            </Link>
          </Button>
        </>
      }
      menu={
        <>
          {spreadsheet.menuItem}
          <DropdownMenuItem
            asChild
            className={sectionMenuItemClassName}
          >
            <Link
              to={ROUTES.organizer.eventCancellationTerms}
              params={{ eventId }}
            >
              {t("paymentsOverview.cancellationTerms")}
            </Link>
          </DropdownMenuItem>
        </>
      }
      primary={
        <Button
          asChild
          size="lg"
        >
          <Link
            to={ROUTES.organizer.eventPaymentsImport}
            params={{ eventId }}
          >
            <Plus aria-hidden />
            {t("paymentsOverview.uploadStatement")}
          </Link>
        </Button>
      }
    />
  )
}
