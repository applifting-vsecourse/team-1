import { useEffect, useRef } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useForm, useWatch } from "react-hook-form"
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
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { currentLanguage } from "@/i18n"
import { notify } from "@/lib/notify"
import { cn } from "@/lib/utils"

import { refreshCostCategories } from "@/features/economics/api/categories"
import {
  COST_CALCULATIONS,
  costCategoriesQueryOptions,
  costKeys,
  createCostItem,
  updateCostItem,
  type CostCalculation,
  type CostItemInput,
  type ListedCostItem,
} from "@/features/economics/api/costs"
import { AmountInput } from "@/features/economics/components/AmountInput"
import { CostCalculationResult } from "@/features/economics/components/CostCalculationResult"
import {
  groupAmount,
  groupAmountInput,
  MAX_AMOUNT_CZK,
  MAX_QUANTITY,
  parseAmount,
} from "@/features/economics/lib/amount"

type Values = {
  name: string
  categoryId: string
  calculation: CostCalculation
  amount: string
  quantity: string
}

const PRICE_LABELS = {
  FIXED: "dialog.amountLabel",
  PER_PARTICIPANT: "dialog.participantPriceLabel",
  PER_COUNT: "dialog.unitPriceLabel",
} as const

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
  const language = currentLanguage()
  const client = useQueryClient()
  const categories = useQuery(costCategoriesQueryOptions(eventId, language))
  // The chosen category of an edited item is an option before the list of categories arrives.
  const options =
    categories.data ?? (item ? [{ id: item.categoryId, name: item.categoryName }] : [])
  const wholeNumber = (message: string) =>
    z.string().refine((text) => parseAmount(text, language) !== null, message)
  const schemaFor = (calculation: CostCalculation) =>
    z.object({
      name: z.string().trim().min(1, t("dialog.nameRequired")),
      categoryId: z.string().min(1, t("dialog.categoryRequired")),
      calculation: z.enum(COST_CALCULATIONS),
      amount: wholeNumber(t("dialog.amountInvalid")).refine(
        (text) => (parseAmount(text, language) ?? 0) <= MAX_AMOUNT_CZK,
        t("dialog.amountTooHigh"),
      ),
      // A quantity left in a hidden field is not checked.
      quantity:
        calculation === "PER_COUNT"
          ? wholeNumber(t("dialog.quantityInvalid")).refine(
              (text) => (parseAmount(text, language) ?? 0) <= MAX_QUANTITY,
              t("dialog.quantityTooHigh"),
            )
          : z.string(),
    })
  const form = useForm<Values>({
    resolver: (values, context, options) =>
      zodResolver(schemaFor(values.calculation))(values, context, options),
    defaultValues: {
      name: item?.name ?? "",
      categoryId: item?.categoryId ?? "",
      calculation: item?.calculation ?? "FIXED",
      amount: item ? groupAmount(String(item.amount), language) : "",
      quantity: item?.quantity == null ? "" : groupAmount(String(item.quantity), language),
    },
  })
  const calculation = useWatch({ control: form.control, name: "calculation" })
  const categoryId = useWatch({ control: form.control, name: "categoryId" })
  // A chosen category gone from the reloaded list has to be chosen again.
  const isCategoryGone =
    categoryId !== "" && categories.data?.every(({ id }) => id !== categoryId) === true
  const { setValue, setError } = form
  const categoryRequired = t("dialog.categoryRequired")
  useEffect(() => {
    if (!isCategoryGone) return
    setValue("categoryId", "")
    setError("categoryId", { message: categoryRequired })
  }, [isCategoryGone, setValue, setError, categoryRequired])
  // Prices as typed, per calculation. One without its own keeps the price in the field (D-262).
  const typedPrices = useRef<Partial<Record<CostCalculation, string>>>(
    item ? { [item.calculation]: String(item.amount) } : {},
  )
  const showPriceOf = (next: CostCalculation) => {
    const price = typedPrices.current[next] ?? form.getValues("amount")
    // After a save attempt every shown price is checked: the one left behind says nothing about it.
    form.setValue("amount", groupAmount(price, language), {
      shouldValidate: form.formState.isSubmitted,
    })
  }
  const mutation = useMutation({
    mutationFn: (input: CostItemInput) =>
      item ? updateCostItem(eventId, item.id, input) : createCostItem(eventId, input),
    // The chosen category may have been removed since the list was loaded.
    onError: () => refreshCostCategories(client, eventId),
    // The dialog stays pending until the list is current, also after a refused change.
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
  const submit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync({
        ...values,
        // The schema let only readable numbers through.
        amount: parseAmount(values.amount, language)!,
        quantity:
          values.calculation === "PER_COUNT" ? parseAmount(values.quantity, language) : null,
      })
    } catch {
      return
    }
    notify.success(t(item ? "edit.saved" : "dialog.added"))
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
                        placeholder={t("dialog.namePlaceholder")}
                        className="h-control py-0"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="categoryId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("dialog.categoryLabel")}</FormLabel>
                    <Select
                      name={field.name}
                      value={field.value}
                      onValueChange={(value) => {
                        form.clearErrors("categoryId")
                        field.onChange(value)
                      }}
                    >
                      <FormControl>
                        <SelectTrigger
                          ref={field.ref}
                          aria-required
                          className="h-control w-full py-0"
                        >
                          <SelectValue placeholder={t("dialog.categoryPlaceholder")} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {options.map((category) => (
                          <SelectItem
                            key={category.id}
                            value={category.id}
                          >
                            {category.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="calculation"
                render={({ field }) => (
                  <div className="flex flex-col gap-2">
                    <Label
                      id="cost-item-calculation"
                      className="leading-5"
                    >
                      {t("columns.calculation")}
                    </Label>
                    <RadioGroup
                      ref={field.ref}
                      name={field.name}
                      value={field.value}
                      onValueChange={(next) => {
                        showPriceOf(next as CostCalculation)
                        field.onChange(next)
                      }}
                      aria-labelledby="cost-item-calculation"
                      className="gap-2"
                    >
                      {COST_CALCULATIONS.map((option) => (
                        <div
                          key={option}
                          className="flex items-center gap-3"
                        >
                          <RadioGroupItem
                            value={option}
                            id={`cost-item-${option}`}
                            className="size-5"
                          />
                          <Label
                            htmlFor={`cost-item-${option}`}
                            className="text-base font-normal"
                          >
                            {t(`calculation.${option}`)}
                          </Label>
                        </div>
                      ))}
                    </RadioGroup>
                  </div>
                )}
              />
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:gap-3">
                <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem className="w-full sm:flex-1">
                      <FormLabel>{t(PRICE_LABELS[calculation])}</FormLabel>
                      <FormControl>
                        <AmountInput
                          language={language}
                          {...field}
                          onChange={(event) => {
                            groupAmountInput(event, field.value, language)
                            typedPrices.current[calculation] = event.target.value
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
                {calculation === "PER_COUNT" ? (
                  <FormField
                    control={form.control}
                    name="quantity"
                    render={({ field }) => (
                      <FormItem className="w-full sm:flex-1">
                        <FormLabel>{t("dialog.quantityLabel")}</FormLabel>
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
                            className="h-control py-0"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : null}
              </div>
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
            <DialogFooter className="gap-2 sm:gap-3 sm:*:flex-none">
              {/* First in the DOM: left on desktop, last on a phone. */}
              {onDelete ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="lg"
                  // The frame's „danger“ red, the one of the „Smazat“ button.
                  className="text-base font-semibold text-field-error sm:mr-auto"
                  disabled={isPending}
                  onClick={onDelete}
                >
                  {t("edit.delete")}
                </Button>
              ) : null}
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
                // The loading mark stands before „Přidávám…“; „Uložit“ keeps its label.
                className={cn(
                  "text-base font-semibold",
                  isPending && !item && "flex-row-reverse text-sm font-medium sm:min-w-55",
                )}
                isPending={isPending}
              >
                {item ? t("edit.submit") : t(isPending ? "dialog.submitting" : "add")}
              </PendingButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
