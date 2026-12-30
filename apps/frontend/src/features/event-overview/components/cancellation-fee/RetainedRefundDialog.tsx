import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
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
import { Input } from "@/components/ui/input"
import { currentLanguage } from "@/i18n"
import { groupAmount } from "@/lib/amount"
import { translatedErrorMessage } from "@/lib/api-client"
import { formatCzk } from "@/lib/money"
import { termLine } from "@/lib/term-label"

import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { useRetainedRefundForm } from "@/features/event-overview/hooks/useRetainedRefundForm"

/** A refund of the kept amount lowers the income; it is offered once the overpayment is used up. */
// Figma (Design system v2): Dialog · Zapsat vratku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28125-29042 (chyba: 28132-31991)
export function RetainedRefundDialog({
  application,
  term,
  onClose,
}: {
  application: PaymentApplication
  term: PaymentTerm
  onClose: () => void
}) {
  const { t } = useTranslation("economics")
  const language = currentLanguage()
  const { form, submit, keptAfter, error, isPending } = useRetainedRefundForm({
    application,
    term,
    onSaved: onClose,
  })

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent className="gap-4 sm:max-w-160">
        <DialogTitle className="text-2xl/8">{t("cancellationFee.refundTitle")}</DialogTitle>
        <DialogDescription className="text-base text-foreground">
          {t("cancellationFee.contextKept", {
            term: termLine(term),
            amount: formatCzk(term.retainedCzk),
          })}
        </DialogDescription>
        <Form {...form}>
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              void submit(event)
            }}
          >
            <fieldset
              inert={isPending}
              className="flex min-w-0 flex-col gap-4"
            >
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("cancellationFee.refundLabel")}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        onBlur={() => {
                          field.onChange(groupAmount(field.value, language))
                          field.onBlur()
                        }}
                        aria-required
                        autoComplete="off"
                        inputMode="numeric"
                        className="h-12 py-0"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </fieldset>
            {keptAfter !== null ? (
              <p className="text-sm text-muted-foreground">
                {t("cancellationFee.keptAfter", { amount: formatCzk(keptAfter) })}
              </p>
            ) : null}
            {error ? (
              <Alert variant="destructive">
                <AlertTitle>
                  {translatedErrorMessage(error) ?? t("cancellationFee.refundFailed")}
                </AlertTitle>
              </Alert>
            ) : null}
            <DialogFooter className="gap-2 sm:gap-3 sm:*:flex-1 [&>button]:min-h-12">
              <DialogClose asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="xl"
                  className="px-5"
                  disabled={isPending}
                >
                  {t("cancellationFee.back")}
                </Button>
              </DialogClose>
              <PendingButton
                type="submit"
                size="xl"
                className="px-5"
                isPending={isPending}
              >
                {t("cancellationFee.refundTitle")}
              </PendingButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
