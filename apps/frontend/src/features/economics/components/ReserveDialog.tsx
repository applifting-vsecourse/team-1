import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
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
import { currentLanguage } from "@/i18n"
import { groupAmount, groupAmountInput, MAX_AMOUNT_CZK, parseAmount } from "@/lib/amount"
import { notify } from "@/lib/notify"

import { costKeys, saveReserve, type Reserve } from "@/features/economics/api/costs"
import { AmountInput } from "@/features/economics/components/AmountInput"

type Values = { amount: string }

// The budget reserve of the event, new or being changed (`reserve`): one amount, the rest of the
// dialog is that of an item.
export function ReserveDialog({
  eventId,
  reserve,
  onSaved,
  onClose,
  onCloseAutoFocus,
}: {
  eventId: string
  reserve?: Reserve
  onSaved: () => void
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation("economics")
  const language = currentLanguage()
  const client = useQueryClient()
  const schema = z.object({
    amount: z
      .string()
      .refine((text) => parseAmount(text, language) !== null, t("reserve.amountInvalid"))
      .refine(
        (text) => (parseAmount(text, language) ?? 0) <= MAX_AMOUNT_CZK,
        t("reserve.amountTooHigh"),
      ),
  })
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { amount: reserve ? groupAmount(String(reserve.amount), language) : "" },
  })
  const mutation = useMutation({
    mutationFn: (amount: number) => saveReserve(eventId, amount),
    // The dialog stays pending until the list is current, also after a refused change.
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
  const submit = form.handleSubmit(async (values) => {
    try {
      // The schema let only a readable number through.
      await mutation.mutateAsync(parseAmount(values.amount, language)!)
    } catch {
      return
    }
    notify.success(t("reserve.saved"))
    onSaved()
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
        aria-describedby={undefined}
        className="gap-4 sm:max-w-120"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogTitle className="text-xl/7">
          {t(reserve ? "reserve.editTitle" : "reserve.addTitle")}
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
            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertTitle>{mutation.error.message}</AlertTitle>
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
                  {t("dialog.cancel")}
                </Button>
              </DialogClose>
              <PendingButton
                type="submit"
                size="lg"
                className="text-base font-semibold"
                isPending={isPending}
              >
                {t("reserve.submit")}
              </PendingButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
