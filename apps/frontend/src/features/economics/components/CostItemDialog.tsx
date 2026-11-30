import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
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

import {
  costCategoriesQueryOptions,
  costKeys,
  createCostItem,
  updateCostItem,
  type CostItemInput,
  type ListedCostItem,
} from "@/features/economics/api/costs"
import { groupAmount, MAX_AMOUNT_CZK, parseAmount } from "@/features/economics/lib/amount"

type Values = { name: string; categoryId: string; amount: string }

// A cost item with a fixed amount, new or being changed (`item`); N4 and N5 add the other
// calculations to the same choice.
// Figma (Design system v2): #814 Dialog · Přidat položku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-48363 (360 px: node-id=27774-48479); chyby a odesílání 27774-48583 / 27774-48758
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
  const schema = z.object({
    name: z.string().trim().min(1, t("dialog.nameRequired")),
    categoryId: z.string().min(1, t("dialog.categoryRequired")),
    amount: z
      .string()
      .refine((text) => parseAmount(text, language) !== null, t("dialog.amountInvalid"))
      .refine(
        (text) => (parseAmount(text, language) ?? 0) <= MAX_AMOUNT_CZK,
        t("dialog.amountTooHigh"),
      ),
  })
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: item?.name ?? "",
      categoryId: item?.categoryId ?? "",
      amount: item ? groupAmount(String(item.amount), language) : "",
    },
  })
  const mutation = useMutation({
    mutationFn: (input: CostItemInput) =>
      item ? updateCostItem(eventId, item.id, input) : createCostItem(eventId, input),
    // The dialog stays pending until the list is current, also after a refused change.
    onSettled: () => client.invalidateQueries({ queryKey: costKeys.items(eventId) }),
  })
  const submit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync({
        ...values,
        // The schema let only a readable amount through.
        amount: parseAmount(values.amount, language)!,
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
                        className="h-12"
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
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger
                          ref={field.ref}
                          aria-required
                          className="h-12 w-full"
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
              <div className="flex flex-col gap-2">
                <Label
                  id="cost-item-calculation"
                  className="leading-5"
                >
                  {t("columns.calculation")}
                </Label>
                <RadioGroup
                  value="FIXED"
                  aria-labelledby="cost-item-calculation"
                >
                  <div className="flex items-center gap-3">
                    <RadioGroupItem
                      value="FIXED"
                      id="cost-item-fixed"
                      className="size-5"
                    />
                    <Label
                      htmlFor="cost-item-fixed"
                      className="text-base font-normal"
                    >
                      {t("calculation.FIXED")}
                    </Label>
                  </div>
                </RadioGroup>
              </div>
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
                        className="h-12"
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
                  {t("edit.delete")}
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
                // The loading mark stands before „Přidávám…“; „Uložit“ keeps its label.
                className={cn(
                  "px-5",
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
