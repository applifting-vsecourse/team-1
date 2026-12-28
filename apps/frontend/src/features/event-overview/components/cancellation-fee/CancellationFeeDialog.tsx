import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { PendingButton } from "@/components/atoms/PendingButton"
import { DateField } from "@/components/molecules/DateField"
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
import { isIsoDate, todayIsoInAppZone } from "@/lib/date-input"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"
import { termLine } from "@/lib/term-label"

import { writeCancellationFee } from "@/features/event-overview/api/payments"
import type { PaymentApplication, PaymentTerm } from "@/features/event-overview/api/payments"
import { useRefreshAfterCancellationFee } from "@/features/event-overview/components/cancellation-fee/useCancellationFeeSaved"

type Values = { date: string; amount: string }

/**
 * Writes the amount a cancelled term keeps, or changes it. The most that can be kept is the
 * term's overpayment plus what it already keeps.
 */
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
  const language = currentLanguage()
  const refresh = useRefreshAfterCancellationFee(application.eventId)
  const isEdit = term.retainedCzk > 0
  const maximum = term.refundableCzk + term.retainedCzk
  const schema = z.object({
    date: z.string().refine(isIsoDate, t("cancellationFee.dateInvalid")),
    amount: z
      .string()
      .refine((text) => (parseAmount(text, language) ?? 0) > 0, t("cancellationFee.amountInvalid"))
      .refine(
        (text) => (parseAmount(text, language) ?? 0) <= maximum,
        t("cancellationFee.amountTooHigh", { amount: formatCzk(maximum) }),
      ),
  })
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      date: term.retainedOn ?? todayIsoInAppZone(),
      amount: groupAmount(String(isEdit ? term.retainedCzk : term.refundableCzk), language),
    },
  })
  const mutation = useMutation({
    mutationFn: (values: Values) =>
      writeCancellationFee(application.id, term.termId, {
        date: values.date,
        // The schema let only a readable number through.
        amountCzk: parseAmount(values.amount, language)!,
      }),
    onSettled: refresh,
  })
  const submit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync(values)
    } catch {
      return
    }
    notify.success(t(isEdit ? "cancellationFee.saved" : "cancellationFee.written"))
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
            <fieldset
              inert={isPending}
              className="flex min-w-0 flex-col gap-4"
            >
              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("cancellationFee.dateLabel")}</FormLabel>
                    <FormControl>
                      <DateField
                        {...field}
                        aria-required
                        isCompact
                        className="h-12 py-0 pr-12"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("cancellationFee.amountLabel")}</FormLabel>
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
              {onDelete ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="xl"
                  className="self-start px-5 text-field-error"
                  disabled={isPending}
                  onClick={onDelete}
                >
                  {t("cancellationFee.deleteLink")}
                </Button>
              ) : null}
            </fieldset>
            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertTitle>
                  {translatedErrorMessage(mutation.error) ?? t("cancellationFee.saveFailed")}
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
