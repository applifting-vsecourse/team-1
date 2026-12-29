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
import { Form } from "@/components/ui/form"
import { translatedErrorMessage } from "@/lib/api-client"
import { formatCzk } from "@/lib/money"
import { termLine } from "@/lib/term-label"

import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { CancellationFeeFields } from "@/features/event-overview/components/cancellation-fee/CancellationFeeFields"
import { useCancellationFeeForm } from "@/features/event-overview/components/cancellation-fee/useCancellationFeeForm"

/** Writes the amount a cancelled term keeps, or changes it. */
// Figma (Design system v2): Dialog · Zapsat ponechanou částku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28064-21511 (360 px: 28064-21906; chyba: 28132-31061)
// Figma (Design system v2): Dialog · Upravit ponechanou částku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28125-27520
export function CancellationFeeDialog({
  application,
  term,
  onDelete,
  onClose,
}: {
  application: PaymentApplication
  term: PaymentTerm
  onDelete?: () => void
  onClose: () => void
}) {
  const { t } = useTranslation("economics")
  const { form, submit, isEdit, maximum, error, isPending } = useCancellationFeeForm({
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
        <DialogTitle className="text-2xl/8">
          {t(isEdit ? "cancellationFee.editTitle" : "cancellationFee.writeTitle")}
        </DialogTitle>
        <DialogDescription className="text-base text-foreground">
          {t(isEdit ? "cancellationFee.contextMaximum" : "cancellationFee.contextOverpayment", {
            term: termLine(term),
            amount: formatCzk(isEdit ? maximum : term.refundableCzk),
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
            <CancellationFeeFields
              form={form}
              isPending={isPending}
              onDelete={onDelete}
            />
            {error ? (
              <Alert variant="destructive">
                <AlertTitle>
                  {translatedErrorMessage(error) ?? t("cancellationFee.saveFailed")}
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
                {t(isEdit ? "cancellationFee.save" : "cancellationFee.submit")}
              </PendingButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
