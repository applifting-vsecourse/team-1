import type { Control } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"

import type { CostItemValues } from "@/features/economics/components/CostItemDialog/lib/cost-item-form"

export function CostItemNameField({ control }: { control: Control<CostItemValues> }) {
  const { t } = useTranslation("economics")
  return (
    <FormField
      control={control}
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
  )
}
