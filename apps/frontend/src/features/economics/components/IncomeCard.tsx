import type { ReactNode } from "react"
import { useState } from "react"
import { Pencil, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { EmptyState } from "@/components/molecules/EmptyState"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { formatDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"

import type { Income } from "@/features/economics/api/costs"
import { DeleteIncomeDialog } from "@/features/economics/components/DeleteIncomeDialog"
import { IncomeDialog } from "@/features/economics/components/IncomeDialog"
import { returnFocus } from "@/features/economics/lib/focus"

type OpenDialog = { type: "add" } | { type: "edit" | "delete"; income: Income }

// The buttons of an expense row.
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
        {incomes.length > 0 ? addAction : null}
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
            <div
              aria-hidden
              className="hidden grid-cols-[minmax(0,1fr)_26%_16%_11rem] border-b px-4 py-2 text-sm font-semibold md:grid"
            >
              <span>{t("income.item")}</span>
              <span>{t("income.date")}</span>
              <span className="text-right">{t("income.amount")}</span>
            </div>
            <ul className="flex flex-col divide-y divide-border">
              {incomes.map((income) => (
                <li
                  key={income.id}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 px-4 py-2 text-sm md:grid-cols-[minmax(0,1fr)_26%_16%_11rem] md:gap-x-0"
                >
                  <span className="row-span-3 md:hidden">
                    <DateTile date={income.date} />
                  </span>
                  <span className="flex min-w-0 items-center gap-3 wrap-anywhere md:pr-3">
                    <span className="hidden shrink-0 md:block">
                      <DateTile date={income.date} />
                    </span>
                    {income.name}
                  </span>
                  <span className="col-start-2 row-start-3 text-muted-foreground md:row-start-auto">
                    {formatDate(income.date)}
                  </span>
                  <span className="col-start-2 row-start-2 font-semibold tabular-nums md:col-start-3 md:row-start-auto md:text-right">
                    {formatCzk(income.amount)}
                  </span>
                  {income.kind === "CANCELLATION_FEE" ? null : (
                    <span className="col-start-3 row-span-3 row-start-1 flex justify-end md:col-start-4 md:row-span-1 md:row-start-auto">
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
                </li>
              ))}
            </ul>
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
