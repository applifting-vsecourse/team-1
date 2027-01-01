import type { ReactNode } from "react"
import { useState } from "react"
import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { SectionActions } from "@/components/molecules/SectionActions"
import { Button } from "@/components/ui/button"

import type { Income } from "@/features/economics/api/costs"
import { DeleteIncomeDialog } from "@/features/economics/components/IncomeCard/DeleteIncomeDialog"
import { IncomeTable } from "@/features/economics/components/IncomeCard/IncomeTable"
import { IncomeDialog } from "@/features/economics/components/IncomeDialog/IncomeDialog"
import { returnFocus } from "@/features/economics/lib/focus"

type OpenDialog = { type: "add" } | { type: "edit" | "delete"; income: Income }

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
      <Plus aria-hidden />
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
        <IncomeTable
          eventId={eventId}
          incomes={incomes}
          total={total}
          onEdit={(income) => setDialog({ type: "edit", income })}
          onDelete={(income) => setDialog({ type: "delete", income })}
        />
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
