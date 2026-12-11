import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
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
import { translatedErrorMessage } from "@/lib/api-client"
import { isIsoDate, todayIsoInAppZone } from "@/lib/date-input"
import { notify } from "@/lib/notify"

import {
  costKeys,
  createIncome,
  updateIncome,
  type Income,
  type IncomeInput,
} from "@/features/economics/api/costs"
import { groupAmount, MAX_AMOUNT_CZK, parseAmount } from "@/features/economics/lib/amount"

type Values = { name: string; amount: string; date: string }

// A new income starts with today's date.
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
  const language = currentLanguage()
  const client = useQueryClient()
  const schema = z.object({
    name: z.string().refine((text) => text.trim() !== "", t("dialog.nameRequired")),
    amount: z
      .string()
      .refine((text) => (parseAmount(text, language) ?? 0) > 0, t("expense.amountInvalid"))
      .refine(
        (text) => (parseAmount(text, language) ?? 0) <= MAX_AMOUNT_CZK,
        t("dialog.amountTooHigh"),
      ),
    date: z.string().refine(isIsoDate, t("expense.dateInvalid")),
  })
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: income?.name ?? "",
      amount: income ? groupAmount(String(income.amount), language) : "",
      date: income?.date ?? todayIsoInAppZone(),
    },
  })
  const mutation = useMutation({
    mutationFn: (input: IncomeInput) =>
      income ? updateIncome(eventId, income.id, input) : createIncome(eventId, input),
    // The dialog stays pending until the result is current, also after a refused change.
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
  const submit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync({
        name: values.name.trim(),
        // The schema let only a readable number through.
        amount: parseAmount(values.amount, language)!,
        date: values.date,
      })
    } catch {
      return
    }
    notify.success(t(income ? "income.saved" : "income.added"))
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
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("dialog.nameLabel")}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        aria-required
                        autoComplete="off"
                        maxLength={200}
                        placeholder={t("income.namePlaceholder")}
                        className="h-12 py-0"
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
                    <FormLabel>{t("dialog.amountLabel")}</FormLabel>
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
                        placeholder="0"
                        className="h-12 py-0"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("expense.dateLabel")}</FormLabel>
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
            </fieldset>
            <p className="text-sm text-muted-foreground">{t("dialog.requiredNote")}</p>
            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertTitle>
                  {translatedErrorMessage(mutation.error) ?? t("income.saveFailed")}
                </AlertTitle>
              </Alert>
            ) : null}
            <DialogFooter className="gap-2 sm:gap-3 sm:*:flex-none [&>button]:min-h-12">
              {/* First in the DOM: left on desktop, last on a phone. */}
              {onDelete ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="xl"
                  // The frame's „danger“ red, the one of the „Smazat“ button.
                  className="px-5 text-field-error sm:mr-auto"
                  disabled={isPending}
                  onClick={onDelete}
                >
                  {t("income.delete")}
                </Button>
              ) : null}
              <DialogClose asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="xl"
                  className="px-5"
                  disabled={isPending}
                >
                  {t("dialog.cancel")}
                </Button>
              </DialogClose>
              <PendingButton
                type="submit"
                size="xl"
                className="px-5"
                isPending={isPending}
              >
                {t(income ? "edit.submit" : "income.add")}
              </PendingButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
