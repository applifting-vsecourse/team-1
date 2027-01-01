import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatCzk } from "@/lib/money"

import type { Income } from "@/features/economics/api/costs"
import { IncomeRow } from "@/features/economics/components/IncomeCard/IncomeRow"

// Figma: Další příjmy · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-110125 (360 px: 28384-110730)
export function IncomeTable({
  eventId,
  incomes,
  total,
  onEdit,
  onDelete,
}: {
  eventId: string
  incomes: Income[]
  total: number
  onEdit: (income: Income) => void
  onDelete: (income: Income) => void
}) {
  const { t } = useTranslation("economics")
  return (
    <>
      <p className="text-sm text-muted-foreground">{t("itemCount", { total: incomes.length })}</p>
      <Card className="gap-0 overflow-hidden p-0">
        <Table
          className="block md:table"
          aria-label={t("income.title")}
        >
          <TableHeader className="hidden md:table-header-group">
            <TableRow>
              <TableHead className="pl-4">{t("income.item")}</TableHead>
              <TableHead className="w-1/4">{t("income.date")}</TableHead>
              <TableHead className="text-right">{t("income.amount")}</TableHead>
              <TableHead className="w-46" />
            </TableRow>
          </TableHeader>
          <TableBody className="block md:table-row-group">
            {incomes.map((income) => (
              <IncomeRow
                key={income.id}
                eventId={eventId}
                income={income}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </TableBody>
        </Table>
        <p className="flex items-center gap-2 border-t border-border-strong bg-wash p-4 md:pr-48">
          <span className="min-w-0 flex-1 font-semibold">{t("income.total")}</span>
          <span className="text-base/6 font-semibold tabular-nums">{formatCzk(total)}</span>
        </p>
      </Card>
    </>
  )
}
