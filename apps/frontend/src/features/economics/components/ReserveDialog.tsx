import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { groupAmount, groupAmountInput } from "@/lib/amount"

import type { OriginalReserve } from "@/features/economics/api/costs"
import { AmountInput } from "@/features/economics/components/AmountInput"
import { useReserveForm } from "@/features/economics/hooks/useReserveForm"

// The reserve follows the item dialogs below, with a single amount and no category or calculation.
// Figma (Design system v2): #814 Dialog · Přidat položku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-48363 (360 px: node-id=27774-48479)
// Figma (Design system v2): #815 Dialog · Upravit položku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-48918 (360 px: node-id=27774-49039)
export function ReserveDialog({
  eventId,
  original,
  hasReserve,
  onSaved,
  onClose,
  onCloseAutoFocus,
}: {
  eventId: string
  original?: OriginalReserve
  hasReserve: boolean
  onSaved: () => void
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation(["economics", "common"])
  const { form, language, submit, isPending, isBlocked, errorMessage } = useReserveForm(
    eventId,
    original,
    hasReserve,
    () => {
      onSaved()
      onClose()
    },
  )

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="gap-4 sm:max-w-120"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogTitle className="text-xl/7">
          {t(original ? "reserve.editTitle" : "reserve.addTitle")}
        </DialogTitle>
        <Form {...form}>
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              void submit(event)
            }}
          >
            {/* Locked while sending; the field keeps its look, only „Cancel“ turns grey. */}
            <fieldset
              inert={isPending}
              disabled={isBlocked}
              className="flex min-w-0 flex-col gap-4"
            >
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("reserve.amountLabel")}</FormLabel>
                    <FormControl>
                      <AmountInput
                        language={language}
                        {...field}
                        onChange={(event) => {
                          groupAmountInput(event, field.value, language)
                          field.onChange(event)
                        }}
                        onBlur={() => {
                          field.onChange(groupAmount(field.value, language))
                          field.onBlur()
                        }}
                        aria-required
                        autoComplete="off"
                        inputMode="numeric"
                        placeholder="0"
                        className="h-control py-0"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </fieldset>
            <p className="text-sm text-muted-foreground">{t("dialog.requiredNote")}</p>
            {errorMessage ? (
              <Alert variant="destructive">
                <AlertTitle>{errorMessage}</AlertTitle>
              </Alert>
            ) : null}
            <DialogFooter className="gap-2 sm:gap-3 sm:*:flex-none">
              <DialogClose asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="text-base font-semibold"
                  disabled={isPending}
                >
                  {t(isBlocked ? "common:close" : "dialog.cancel")}
                </Button>
              </DialogClose>
              {isBlocked ? null : (
                <PendingButton
                  type="submit"
                  size="lg"
                  className="text-base font-semibold"
                  isPending={isPending}
                >
                  {t("reserve.submit")}
                </PendingButton>
              )}
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
