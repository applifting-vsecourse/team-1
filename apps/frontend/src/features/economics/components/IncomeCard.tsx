import type { ReactNode } from "react"
import { useState } from "react"
import { Pencil, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { EmptyState } from "@/components/molecules/EmptyState"
import { SectionActions } from "@/components/molecules/SectionActions"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import type { Income } from "@/features/economics/api/costs"
import { DeleteIncomeDialog } from "@/features/economics/components/DeleteIncomeDialog"
import { IncomeDialog } from "@/features/economics/components/IncomeDialog"
import { returnFocus } from "@/features/economics/lib/focus"

type OpenDialog = { type: "add" } | { type: "edit" | "delete"; income: Income }

// The buttons of an income row.
// 44 px touch target on a phone, 36 px on desktop.
const iconButton = "size-control text-muted-foreground hover:bg-card active:bg-card md:size-9"
const addButton = "[data-income-add]"

// Figma: Další příjmy · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-110125 (360 px: 28384-110730)
// Figma: Prázdný stav · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-154368 (360 px: 28384-154607)
export function IncomeCard({
  navigation,
  summary,
  eventId,
  incomes,
  total,
}: {
  navigation: ReactNode
  summary: ReactNode
  eventId: string
  incomes: Income[]
  total: number
}) {
  const { t } = useTranslation("economics")
  const [dialog, setDialog] = useState<OpenDialog>()
  const close = () => {
    setDialog(undefined)
  }
  /** Back to the button that opened the dialog, or to „Add income“ when it is gone. */
  const focusAfter = (selector: string) => (event: Event) => {
    event.preventDefault()
    returnFocus([selector, addButton])
  }

  const addAction = (
    <Button
      data-income-add
      size="lg"
      className="w-full lg:w-auto"
      onClick={() => setDialog({ type: "add" })}
    >
      {t("income.add")}
    </Button>
  )
  return (
    <>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        {navigation}
        {incomes.length > 0 ? <SectionActions primary={addAction} /> : null}
      </div>
      {summary}
      {incomes.length === 0 ? (
        <EmptyState
          title={t("income.emptyTitle")}
          message={t("income.empty")}
          action={addAction}
          className="mx-auto w-full max-w-102 px-12 py-12 md:px-6 md:py-22"
        />
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {t("itemCount", { total: incomes.length })}
          </p>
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
                  <TableRow
                    key={income.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 px-4 py-2 md:table-row"
                  >
                    <TableCell className="contents whitespace-normal md:table-cell md:pl-4">
                      <span className="row-span-3 md:hidden">
                        <DateTile date={income.date} />
                      </span>
                      <span className="flex min-w-0 items-center gap-3 wrap-anywhere">
                        <span className="hidden shrink-0 md:block">
                          <DateTile date={income.date} />
                        </span>
                        {income.name}
                      </span>
                    </TableCell>
                    <TableCell className="col-start-2 row-start-3 text-muted-foreground max-md:p-0">
                      {formatDate(income.date)}
                    </TableCell>
                    <TableCell className="col-start-2 row-start-2 font-semibold tabular-nums max-md:p-0 md:text-right">
                      {formatCzk(income.amount)}
                    </TableCell>
                    <TableCell className="col-start-3 row-span-3 row-start-1 max-md:p-0 md:pr-4">
                      {income.kind === "CANCELLATION_FEE" ? null : (
                        <span className="flex justify-end">
                          <Button
                            data-income-edit={income.id}
                            variant="ghost"
                            size="icon"
                            className={iconButton}
                            aria-label={t("income.editNamed", { name: income.name })}
                            title={t("income.editNamed", { name: income.name })}
                            onClick={() => {
                              setDialog({ type: "edit", income })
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
                              setDialog({ type: "delete", income })
                            }}
                          >
                            <Trash2 aria-hidden />
                          </Button>
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="flex items-center gap-2 border-t border-border-strong bg-wash p-4 md:pr-48">
              <span className="min-w-0 flex-1 font-semibold">{t("income.total")}</span>
              <span className="text-base/6 font-semibold tabular-nums">{formatCzk(total)}</span>
            </p>
          </Card>
        </>
      )}
      {dialog?.type === "add" ? (
        <IncomeDialog
          eventId={eventId}
          onClose={close}
          onCloseAutoFocus={focusAfter(addButton)}
        />
      ) : dialog?.type === "edit" ? (
        <IncomeDialog
          eventId={eventId}
          income={dialog.income}
          onDelete={() => {
            setDialog({ type: "delete", income: dialog.income })
          }}
          onClose={close}
          onCloseAutoFocus={focusAfter(`[data-income-edit="${dialog.income.id}"]`)}
        />
      ) : dialog?.type === "delete" ? (
        <DeleteIncomeDialog
          eventId={eventId}
          income={dialog.income}
          onClose={close}
          onCloseAutoFocus={focusAfter(`[data-income-delete="${dialog.income.id}"]`)}
        />
      ) : null}
    </>
  )
}
