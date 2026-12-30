import { Link } from "@tanstack/react-router"
import { ChevronRight, Pencil, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { DateTile } from "@/components/atoms/DateTile"
import { Button } from "@/components/ui/button"
import { TableCell, TableRow } from "@/components/ui/table"
import { formatDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import type { Income } from "@/features/economics/api/costs"

// The buttons of an income row.
// 44 px touch target on a phone, 36 px on desktop.
const iconButton = "size-control text-muted-foreground hover:bg-card active:bg-card md:size-9"

// Figma (Design system v2): Další příjmy · Storno poplatky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-158452 (360 px: 28384-158594)
// Figma: Další příjmy · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-110125 (360 px: 28384-110730)
export function IncomeRow({
  eventId,
  income,
  onEdit,
  onDelete,
}: {
  eventId: string
  income: Income
  onEdit: (income: Income) => void
  onDelete: (income: Income) => void
}) {
  const { t } = useTranslation("economics")
  return (
    <TableRow className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 px-4 py-2 md:table-row">
      <TableCell className="contents whitespace-normal md:table-cell md:pl-4">
        <span className="row-span-3 md:hidden">
          <DateTile date={income.date} />
        </span>
        <span className="flex min-w-0 items-center gap-3 wrap-anywhere">
          <span className="hidden shrink-0 md:block">
            <DateTile date={income.date} />
          </span>
          {income.kind === "CANCELLATION_FEE" ? (
            <span className="flex min-w-0 flex-col">
              <span>{t("income.cancellationFee")}</span>
              {income.application ? (
                <span className="text-sm text-muted-foreground">{income.application.name}</span>
              ) : null}
            </span>
          ) : (
            income.name
          )}
        </span>
      </TableCell>
      <TableCell className="col-start-2 row-start-3 text-muted-foreground max-md:p-0">
        {formatDate(income.date)}
      </TableCell>
      <TableCell className="col-start-2 row-start-2 font-semibold tabular-nums max-md:p-0 md:text-right">
        {formatCzk(income.amount)}
      </TableCell>
      <TableCell className="col-start-3 row-span-3 row-start-1 max-md:p-0 md:pr-4">
        {income.kind === "CANCELLATION_FEE" ? (
          income.application ? (
            <span className="flex justify-end">
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="max-md:size-control max-md:p-0"
              >
                <Link
                  to={ROUTES.organizer.application}
                  params={{ eventId, applicationId: income.application.id }}
                  aria-label={t("income.applicationDetail")}
                >
                  <span className="max-md:hidden">{t("income.applicationDetail")}</span>
                  <ChevronRight
                    aria-hidden
                    className="md:hidden"
                  />
                </Link>
              </Button>
            </span>
          ) : null
        ) : (
          <span className="flex justify-end">
            <Button
              data-income-edit={income.id}
              variant="ghost"
              size="icon"
              className={iconButton}
              aria-label={t("income.editNamed", { name: income.name })}
              title={t("income.editNamed", { name: income.name })}
              onClick={() => {
                onEdit(income)
              }}
            >
              <Pencil aria-hidden />
            </Button>
            <Button
              data-income-delete={income.id}
              variant="ghost"
              size="icon"
              className={iconButton}
              aria-label={t("income.deleteNamed", { name: income.name })}
              title={t("income.deleteNamed", { name: income.name })}
              onClick={() => {
                onDelete(income)
              }}
            >
              <Trash2 aria-hidden />
            </Button>
          </span>
        )}
      </TableCell>
    </TableRow>
  )
}
