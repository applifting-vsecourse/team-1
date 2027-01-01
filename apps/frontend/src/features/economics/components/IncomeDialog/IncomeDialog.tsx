import { useTranslation } from "react-i18next"

import { Alert, AlertTitle } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Form } from "@/components/ui/form"
import { translatedErrorMessage } from "@/lib/api-client"

import type { Income } from "@/features/economics/api/costs"

import { useIncomeForm } from "./hooks/useIncomeForm"
import { IncomeDialogFooter } from "./IncomeDialogFooter"
import { IncomeFields } from "./IncomeFields"

// Figma (Design system v2): #835 Dialog · Přidat příjem · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27777-146004 (360 px: 27777-146193)
// Figma (Design system v2): #835 Dialog · Upravit příjem · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27777-146368 (360 px: 27777-146558)
export function IncomeDialog({
  eventId,
  income,
  onDelete,
  onClose,
  onCloseAutoFocus,
}: {
  eventId: string
  income?: Income
  onDelete?: () => void
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation("economics")
  const { form, mutation, submit, isPending } = useIncomeForm({ eventId, income, onClose })

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        className="gap-4 sm:max-w-120"
        aria-describedby={undefined}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogTitle className="text-xl/7">
          {t(income ? "income.editTitle" : "income.add")}
        </DialogTitle>
        <Form {...form}>
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              void submit(event)
            }}
          >
            {/* Locked while sending; the fields keep their look, only „Cancel“ turns grey. */}
            <fieldset
              inert={isPending}
              className="flex min-w-0 flex-col gap-4"
            >
              <IncomeFields control={form.control} />
            </fieldset>
            <p className="text-sm text-muted-foreground">{t("dialog.requiredNote")}</p>
            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertTitle>
                  {translatedErrorMessage(mutation.error) ?? t("income.saveFailed")}
                </AlertTitle>
              </Alert>
            ) : null}
            <IncomeDialogFooter
              isEdit={Boolean(income)}
              isPending={isPending}
              onDelete={onDelete}
            />
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
