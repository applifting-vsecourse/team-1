import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { DateField } from "@/components/molecules/DateField"
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"

import type { TermTransport } from "@/features/transport/api/transport"

import type { TransportValues } from "./useTransportDialog"

// Figma: Přidat způsob dopravy · Odjezd · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28355-5221
export function TransportDepartureFields({
  term,
  isRideEdit,
}: {
  term: TermTransport
  isRideEdit: boolean
}) {
  const { t } = useTranslation("transport")
  const form = useFormContext<TransportValues>()
  return (
    <>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("nameLabel")}</FormLabel>
            <FormControl>
              <Input
                {...field}
                maxLength={100}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="departurePlace"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("placeLabel")}</FormLabel>
            <FormControl>
              <Input
                {...field}
                maxLength={200}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="departureAt"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("whenLabel")}</FormLabel>
            <FormControl>
              <DateField
                hasTime
                isCompact
                openOn={term.startsOn}
                max={term.endsOn}
                {...field}
              />
            </FormControl>
            {isRideEdit ? null : <FormDescription>{t("whenHint")}</FormDescription>}
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  )
}
