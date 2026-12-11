import { useState } from "react"
import { Pencil, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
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

// Figma (Design system v2): #835 / Výsledek · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27777-144708 (360 px: 27777-145004)
export function IncomeCard({
  eventId,
  incomes,
  total,
}: {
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

  return (
    <Card className="gap-3 p-5">
      <div className="flex items-center gap-2">
        <h2 className="min-w-0 flex-1 text-base/6 font-semibold">{t("income.title")}</h2>
        <Button
          data-income-add
          variant="outline"
          className="h-9 px-3 font-semibold"
          onClick={() => {
            setDialog({ type: "add" })
          }}
        >
          {t("income.add")}
        </Button>
      </div>
      {incomes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("income.empty")}</p>
      ) : (
        <>
          <ul className="flex flex-col">
            {incomes.map((income) => (
              <li
                key={income.id}
                className="-mx-2 flex min-h-13 items-center gap-2 rounded-md px-2 py-1.5 transition-colors duration-(--duration-fast) ease-(--ease-standard) hover:bg-accent"
              >
                <DateTile date={income.date} />
                {/* On a phone the amount goes under the name, as in the expense cards. */}
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 md:flex-row md:items-center md:gap-2">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="wrap-anywhere">{income.name}</span>
                    <span className="text-xs text-muted-foreground">{formatDate(income.date)}</span>
                  </span>
                  <span className="font-medium tabular-nums">{formatCzk(income.amount)}</span>
                </span>
                {income.kind === "CANCELLATION_FEE" ? null : (
                  <span className="flex shrink-0 justify-end">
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
          <p className="flex items-center gap-2">
            <span className="min-w-0 flex-1 text-sm text-muted-foreground">
              {t("income.total")}
            </span>
            <span className="text-base/6 font-semibold tabular-nums">{formatCzk(total)}</span>
          </p>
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
    </Card>
  )
}
