import { useTranslation } from "react-i18next"

import { Alert, AlertTitle } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Form } from "@/components/ui/form"
import { useBlockStrayFileDrop } from "@/hooks/useBlockStrayFileDrop"
import { translatedErrorMessage } from "@/lib/api-client"

import type { Expense, ListedCostItem, Reserve } from "@/features/economics/api/costs"
import { ExpenseReceiptField } from "@/features/economics/components/ExpenseReceiptField/ExpenseReceiptField"

import { ExpenseDialogFooter } from "./ExpenseDialogFooter"
import { ExpenseFields } from "./ExpenseFields"
import { ExpenseItemSelect } from "./ExpenseItemSelect"
import { ExpenseItemSummary } from "./ExpenseItemSummary"
import { ExpenseReserveField } from "./ExpenseReserveField"
import { useExpenseForm } from "./hooks/useExpenseForm"

// Figma (Design system v2): #818 Dialog · Zapsat výdaj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-49776 (360 px: node-id=27774-49880)
// Figma (Design system v2): #820 Dialog · Zapsat výdaj bez položky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-50538 (360 px: node-id=27774-50645)
// Figma (Design system v2): #819 Dialog · Upravit výdaj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-50148 (360 px: node-id=27774-50260)
export function ExpenseDialog({
  eventId,
  item,
  expense,
  availableItems,
  reserve,
  isFromReserve = false,
  onRecorded,
  onDelete,
  onClose,
  onCloseAutoFocus,
}: {
  eventId: string
  item: ListedCostItem | null
  expense?: Expense
  reserve?: Reserve | null
  /** A new expense starts with the reserve ticked. */
  isFromReserve?: boolean
  /** Expand the destination of a new or moved expense. */
  onRecorded?: (itemId: string | null, isFromReserve: boolean) => void
  availableItems?: Pick<ListedCostItem, "id" | "name">[]
  onDelete?: () => void
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation("economics")
  useBlockStrayFileDrop()
  const {
    form,
    itemId,
    setItemId,
    receiptDraft,
    mutation,
    receiptError,
    submit,
    reserveDraw,
    isSubmitDisabled,
    isPending,
  } = useExpenseForm({ eventId, item, expense, reserve, isFromReserve, onRecorded, onClose })
  const itemOptions = expense ? undefined : availableItems

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        className="gap-4 sm:max-w-120"
        {...(itemOptions && { "aria-describedby": undefined })}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogTitle className="text-xl/7">
          {t(expense ? "expense.editTitle" : "expense.record")}
        </DialogTitle>
        {itemOptions ? null : item ? (
          <ExpenseItemSummary item={item} />
        ) : (
          <DialogDescription className="text-sm text-muted-foreground">
            {t("expense.noItem")}
          </DialogDescription>
        )}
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
              {itemOptions ? (
                <ExpenseItemSelect
                  options={itemOptions}
                  value={itemId}
                  onChange={setItemId}
                />
              ) : null}
              <ExpenseFields control={form.control} />
              <ExpenseReserveField
                reserve={reserve}
                onSelectReserve={reserveDraw.selectReserve}
                balance={reserveDraw.balance}
                isCheckingDraw={reserveDraw.isCheckingDraw || isPending}
                isDrawUnknown={reserveDraw.isDrawUnknown}
              />
              <ExpenseReceiptField
                draft={receiptDraft}
                serverError={receiptError}
                isDisabled={isPending}
                onSelect={(files) => {
                  receiptDraft.add(files)
                  mutation.reset()
                }}
                onChange={mutation.reset}
              />
            </fieldset>
            <p className="text-sm text-muted-foreground">{t("dialog.requiredNote")}</p>
            {mutation.isError && !receiptError ? (
              <Alert variant="destructive">
                <AlertTitle>
                  {translatedErrorMessage(mutation.error) ?? t("expense.saveUnconfirmed")}
                </AlertTitle>
              </Alert>
            ) : null}
            <ExpenseDialogFooter
              isEdit={Boolean(expense)}
              isPending={isPending}
              isCheckingDraw={reserveDraw.isCheckingDraw}
              isSubmitDisabled={isSubmitDisabled}
              onDelete={onDelete}
            />
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
