import { useRef } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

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
import { groupAmount, parseAmount } from "@/lib/amount"
import { translatedErrorMessage } from "@/lib/api-client"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"
import { termLine } from "@/lib/term-label"

import { recordRefund } from "@/features/event-overview/api/payments"
import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { useRefreshAfterCancellationFee } from "@/features/event-overview/components/cancellation-fee/useCancellationFeeSaved"

type Values = { amount: string }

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
  const refresh = useRefreshAfterCancellationFee(application.eventId)
  // One id per dialog: a retry of the same refund must not be recorded twice.
  const requestId = useRef(crypto.randomUUID())
  const schema = z.object({
    amount: z
      .string()
      .refine((text) => (parseAmount(text, language) ?? 0) > 0, t("cancellationFee.amountInvalid"))
      .refine(
        (text) => (parseAmount(text, language) ?? 0) <= term.retainedCzk,
        t("cancellationFee.refundTooHigh", { amount: formatCzk(term.retainedCzk) }),
      ),
  })
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { amount: "" },
  })
  const typed = parseAmount(form.watch("amount"), language) ?? 0
  const left = term.retainedCzk - typed
  const mutation = useMutation({
    mutationFn: (values: Values) =>
      recordRefund(
        application.id,
        requestId.current,
        parseAmount(values.amount, language)!,
        term.termId,
        true,
      ),
    onSettled: refresh,
  })
  const submit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync(values)
    } catch {
      return
    }
    notify.success(t("cancellationFee.refunded"))
    onClose()
  })
  const isPending = mutation.isPending || form.formState.isSubmitting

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
            {typed > 0 && left >= 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("cancellationFee.keptAfter", { amount: formatCzk(left) })}
              </p>
            ) : null}
            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertTitle>
                  {translatedErrorMessage(mutation.error) ?? t("cancellationFee.refundFailed")}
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
