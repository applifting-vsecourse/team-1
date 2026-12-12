import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

import type { TransportValues } from "./useTransportDialog"

// Figma: Přidat způsob dopravy · Kapacita a pokyny · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28355-5576
export function TransportOptionFields({
  isRide,
  isAdding,
}: {
  isRide: boolean
  isAdding: boolean
}) {
  const { t } = useTranslation("transport")
  const form = useFormContext<TransportValues>()
  return (
    <>
      {isRide ? (
        <FormField
          control={form.control}
          name="capacity"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("capacityLabel")}</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  inputMode="numeric"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      ) : null}
      <FormField
        control={form.control}
        name="instructions"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("instructionsLabel")}</FormLabel>
            <FormControl>
              <Textarea
                {...field}
                className={cn("resize-y", isAdding && "min-h-control py-2")}
                rows={isAdding ? 1 : 4}
                placeholder={t("instructionsPlaceholder")}
                maxLength={2000}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  )
}
