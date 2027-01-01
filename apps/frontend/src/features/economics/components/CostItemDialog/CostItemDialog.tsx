import { useTranslation } from "react-i18next"

import { Alert, AlertTitle } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Form } from "@/components/ui/form"

import type { ListedCostItem } from "@/features/economics/api/costs"

import { CostCalculationResult } from "./CostCalculationResult"
import { CostItemCalculationField } from "./CostItemCalculationField"
import { CostItemCategoryField } from "./CostItemCategoryField"
import { CostItemDialogFooter } from "./CostItemDialogFooter"
import { CostItemNameField } from "./CostItemNameField"
import { CostItemPriceFields } from "./CostItemPriceFields"
import { useCostItemCategories } from "./hooks/useCostItemCategories"
import { useCostItemForm } from "./hooks/useCostItemForm"
import { useSaveCostItem } from "./hooks/useSaveCostItem"

// A cost item, new or being changed (`item`). While open, each calculation remembers its own price
// and quantity; only the chosen one is sent, and only „price × quantity“ sends the quantity.
// Figma (Design system v2): #814 Dialog · Přidat položku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-48363 (360 px: node-id=27774-48479); chyby a odesílání 27774-48583 / 27774-48758
// Figma (Design system v2): #816 Dialog · Cena × účastníci · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-49316 (360 px: node-id=27774-49435)
// Figma (Design system v2): #817 Dialog · Cena × počet · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-49542 (360 px: node-id=27774-49665)
// Figma (Design system v2): #815 Dialog · Upravit položku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-48918 (360 px: node-id=27774-49039)
export function CostItemDialog({
  eventId,
  item,
  onDelete,
  onClose,
  onCloseAutoFocus,
}: {
  eventId: string
  item?: ListedCostItem
  onDelete?: () => void
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation("economics")
  const { form, calculation, rememberPrice, showPriceOf } = useCostItemForm(item)
  const options = useCostItemCategories(eventId, item, form)
  const { mutation, submit, isPending } = useSaveCostItem({ eventId, item, form, onClose })

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        // Only the edit dialog has a description: the name of the item.
        {...(item ? {} : { "aria-describedby": undefined })}
        className="gap-4 sm:max-w-120"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogTitle className="text-xl/7">{t(item ? "edit.title" : "dialog.title")}</DialogTitle>
        {item ? (
          <DialogDescription className="text-sm text-muted-foreground">
            {item.name}
          </DialogDescription>
        ) : null}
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
              <CostItemNameField control={form.control} />
              <CostItemCategoryField
                form={form}
                options={options}
              />
              <CostItemCalculationField
                control={form.control}
                onSelect={showPriceOf}
              />
              <CostItemPriceFields
                control={form.control}
                calculation={calculation}
                onPriceTyped={rememberPrice}
              />
              <CostCalculationResult
                eventId={eventId}
                control={form.control}
              />
            </fieldset>
            <p className="text-sm text-muted-foreground">{t("dialog.requiredNote")}</p>
            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertTitle>{mutation.error.message}</AlertTitle>
              </Alert>
            ) : null}
            <CostItemDialogFooter
              isEdit={Boolean(item)}
              isPending={isPending}
              onDelete={onDelete}
            />
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
