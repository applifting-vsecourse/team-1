import { useId, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { TriangleAlert } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { PendingButton } from "@/components/atoms/PendingButton"
import { DateField } from "@/components/molecules/DateField"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useBlockStrayFileDrop } from "@/hooks/useBlockStrayFileDrop"
import { currentLanguage } from "@/i18n"
import { groupAmount, groupAmountInput, MAX_AMOUNT_CZK, parseAmount } from "@/lib/amount"
import { isIsoDate, todayIsoInAppZone } from "@/lib/date-input"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"

import {
  costKeys,
  createExpense,
  updateExpense,
  type Expense,
  type ExpenseInput,
  type ListedCostItem,
  type Reserve,
} from "@/features/economics/api/costs"
import { AmountInput } from "@/features/economics/components/AmountInput"
import {
  receiptErrorFromApi,
  useExpenseReceiptDraft,
} from "@/features/economics/hooks/useExpenseReceiptDraft"

import { ExpenseReceiptField } from "./ExpenseReceiptField"

const NO_ITEM = "no-item"

type Values = { amount: string; date: string; description: string; fromReserve: boolean }

// A new expense starts with today's date.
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
  /** The open budget reserve of the event, if any: the expense can be paid from it (D-388). */
  reserve?: Reserve | null
  /** A new expense starts with the reserve ticked. */
  isFromReserve?: boolean
  /** Called after a new expense is recorded. */
  onRecorded?: (itemId: string | null, isFromReserve: boolean) => void
  availableItems?: Pick<ListedCostItem, "id" | "name">[]
  onDelete?: () => void
  onClose: () => void
  onCloseAutoFocus: (event: Event) => void
}) {
  const { t } = useTranslation("economics")
  useBlockStrayFileDrop()
  const language = currentLanguage()
  const client = useQueryClient()
  const receiptDraft = useExpenseReceiptDraft(expense?.receipts)
  const itemFieldId = useId()
  const [itemId, setItemId] = useState(item?.id ?? NO_ITEM)
  const selectedItemId = itemId === NO_ITEM ? null : itemId
  const itemOptions = expense ? undefined : availableItems
  const schema = z.object({
    amount: z
      .string()
      .refine((text) => (parseAmount(text, language) ?? 0) > 0, t("expense.amountInvalid"))
      .refine(
        (text) => (parseAmount(text, language) ?? 0) <= MAX_AMOUNT_CZK,
        t("dialog.amountTooHigh"),
      ),
    date: z.string().refine(isIsoDate, t("expense.dateInvalid")),
    description: z.string(),
    fromReserve: z.boolean(),
  })
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      amount: expense ? groupAmount(String(expense.amount), language) : "",
      date: expense?.date ?? todayIsoInAppZone(),
      description: expense?.description ?? "",
      fromReserve: expense ? Boolean(expense.fromReserve) : isFromReserve,
    },
  })
  const typedAmount =
    parseAmount(useWatch({ control: form.control, name: "amount" }), language) ?? 0
  const isDrawn = useWatch({ control: form.control, name: "fromReserve" })
  // What the reserve still has, counting an expense being changed as not drawn yet.
  const reserveLeft = reserve
    ? Math.max(reserve.amount - reserve.paid + (expense?.fromReserve ? expense.amount : 0), 0)
    : 0
  const overdraw = typedAmount - reserveLeft
  const mutation = useMutation({
    mutationFn: async (input: ExpenseInput) => {
      if (!expense) return createExpense(eventId, selectedItemId, input)
      await updateExpense(eventId, selectedItemId, expense.id, input)
      return null
    },
    // The dialog stays pending until the list is current, also after a refused change.
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
  const receiptError = receiptErrorFromApi(mutation.error)
  const submit = form.handleSubmit(async (values) => {
    receiptDraft.clearFeedback()
    let recorded
    try {
      recorded = await mutation.mutateAsync({
        // The schema let only a readable number through.
        amount: parseAmount(values.amount, language)!,
        date: values.date,
        description: values.description.trim() || null,
        // Only an event with a reserve says it: without one the request is as it was.
        ...(reserve && { fromReserve: values.fromReserve }),
        ...receiptDraft.input,
      })
    } catch {
      return
    }
    if (!recorded) {
      notify.success(t("expense.saved"))
    } else {
      const { forecastChange } = recorded
      notify.success(
        forecastChange
          ? t("expense.recordedChanged", { change: `+${formatCzk(forecastChange)}` })
          : t("expense.recorded"),
      )
      onRecorded?.(selectedItemId, reserve ? values.fromReserve : false)
    }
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
        {...(itemOptions && { "aria-describedby": undefined })}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogTitle className="text-xl/7">
          {t(expense ? "expense.editTitle" : "expense.record")}
        </DialogTitle>
        {itemOptions ? null : item ? (
          <DialogDescription asChild>
            <div className="flex flex-col gap-1 rounded-control bg-wash px-4 py-3">
              <span className="font-semibold">{item.name}</span>
              <span className="text-sm text-muted-foreground">
                {t("expense.context", {
                  plan: formatCzk(item.plan),
                  paid: formatCzk(item.paid),
                })}
              </span>
            </div>
          </DialogDescription>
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
                <div className="grid gap-2">
                  <Label htmlFor={itemFieldId}>{t("expense.itemLabel")}</Label>
                  <Select
                    value={itemId}
                    onValueChange={setItemId}
                    required
                  >
                    <SelectTrigger
                      id={itemFieldId}
                      className="w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_ITEM}>{t("expense.noItem")}</SelectItem>
                      {itemOptions.map((option) => (
                        <SelectItem
                          key={option.id}
                          value={option.id}
                        >
                          {option.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("expense.amountLabel")}</FormLabel>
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
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("expense.descriptionLabel")}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        autoComplete="off"
                        maxLength={200}
                        placeholder={t("expense.descriptionPlaceholder")}
                        className="h-12 py-0"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {reserve ? (
                <FormField
                  control={form.control}
                  name="fromReserve"
                  render={({ field }) => (
                    <FormItem className="gap-1">
                      <div className="flex items-center gap-3 py-2">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={(checked) => {
                              field.onChange(checked === true)
                            }}
                            aria-describedby={`${itemFieldId}-reserve`}
                          />
                        </FormControl>
                        <FormLabel className="text-base font-normal">
                          {t("expense.fromReserve")}
                        </FormLabel>
                      </div>
                      <div
                        id={`${itemFieldId}-reserve`}
                        className="flex flex-col gap-1 pl-8 text-sm text-muted-foreground"
                      >
                        <p>
                          {t("expense.fromReserveHint")}
                          <br />
                          {t("expense.reserveLeft", { amount: formatCzk(reserveLeft) })}
                        </p>
                        {isDrawn && overdraw > 0 ? (
                          <p className="flex items-center gap-1 font-medium text-field-error">
                            <TriangleAlert
                              aria-hidden
                              className="size-4 shrink-0"
                            />
                            {t("expense.reserveOverdraw", { amount: formatCzk(overdraw) })}
                          </p>
                        ) : null}
                      </div>
                    </FormItem>
                  )}
                />
              ) : null}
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
                <AlertTitle>{mutation.error.message}</AlertTitle>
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
                  {t("expense.delete")}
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
                {t(expense ? "edit.submit" : "expense.record")}
              </PendingButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
