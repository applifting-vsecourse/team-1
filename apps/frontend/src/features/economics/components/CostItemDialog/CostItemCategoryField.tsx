import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import type { CostItemValues } from "@/features/economics/components/CostItemDialog/lib/cost-item-form"

export function CostItemCategoryField({
  form,
  options,
}: {
  form: UseFormReturn<CostItemValues>
  options: { id: string; name: string }[]
}) {
  const { t } = useTranslation("economics")
  return (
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
  )
}
