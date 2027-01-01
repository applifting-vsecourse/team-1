import { Info } from "lucide-react"
import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { TouchHelpTooltip } from "@/components/molecules/TouchHelpTooltip"
import { Checkbox } from "@/components/ui/checkbox"
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import type { SingleRoomValues } from "@/features/events/hooks/useSingleRoomForm"

/** Whether the room is individual, and whom it is for when it is not. Only with rooms by gender. */
export function RoomKindFields({
  form,
  hasInlineHint,
  isIndividual,
  isPending,
}: {
  form: UseFormReturn<SingleRoomValues>
  /** The hint stands under the field instead of behind an icon. */
  hasInlineHint: boolean
  isIndividual: boolean
  isPending: boolean
}) {
  const { t } = useTranslation("events")
  return (
    <>
      <FormField
        control={form.control}
        name="isIndividual"
        render={({ field }) => (
          <FormItem>
            <div className="flex items-center gap-2">
              <FormControl>
                <Checkbox
                  checked={field.value}
                  onCheckedChange={(checked) => {
                    field.onChange(checked === true)
                  }}
                />
              </FormControl>
              <FormLabel className="leading-snug">{t("rooms.individualLabel")}</FormLabel>
              {hasInlineHint ? null : (
                <TouchHelpTooltip
                  icon={<Info aria-hidden />}
                  label={t("rooms.individualHelpLabel")}
                  text={t("rooms.individualHint")}
                  className="-my-2 size-control sm:-my-1 sm:size-8"
                />
              )}
            </div>
            {hasInlineHint ? (
              <FormDescription className="text-xs">{t("rooms.individualHint")}</FormDescription>
            ) : null}
          </FormItem>
        )}
      />
      {!isIndividual ? (
        <FormField
          control={form.control}
          name="gender"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("rooms.genderLabel")}</FormLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={isPending}
              >
                <FormControl>
                  <SelectTrigger
                    className="w-full"
                    ref={field.ref}
                    onBlur={field.onBlur}
                  >
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="FEMALE">{t("rooms.female")}</SelectItem>
                  <SelectItem value="MALE">{t("rooms.male")}</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
      ) : null}
    </>
  )
}
