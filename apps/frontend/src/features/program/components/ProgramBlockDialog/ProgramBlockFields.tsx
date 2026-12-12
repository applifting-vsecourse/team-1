import type { RefObject } from "react"
import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

import type { ProgramBlockInput } from "@/features/program/api/program"
import { TimeSelect } from "@/features/program/components/TimeSelect"
import { formatDay } from "@/features/program/lib/days"

// Figma: Přidat blok programu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=23264-91877
export function ProgramBlockFields({
  nameInput,
  options,
  hasDefaultTimes,
  updateEndTime,
}: {
  nameInput: RefObject<HTMLInputElement | null>
  options: string[]
  hasDefaultTimes: boolean
  updateEndTime: (time: string) => void
}) {
  const { t } = useTranslation("program")
  const form = useFormContext<ProgramBlockInput>()
  return (
    <>
      <FormField
        control={form.control}
        name="date"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("dayLabel")} *</FormLabel>
            <Select
              value={field.value}
              onValueChange={field.onChange}
            >
              <FormControl>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {options.map((day) => (
                  <SelectItem
                    key={day}
                    value={day}
                  >
                    {formatDay(day, hasDefaultTimes ? "short" : "long")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      <div
        className={cn(
          "grid items-start sm:grid-cols-2",
          hasDefaultTimes ? "grid-cols-2 gap-3" : "grid-cols-1 gap-4",
        )}
      >
        <FormField
          control={form.control}
          name="startTime"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("startLabel")} *</FormLabel>
              <FormControl>
                <TimeSelect
                  value={field.value}
                  hasSuggestions={!hasDefaultTimes}
                  onChange={(time) => {
                    field.onChange(time)
                    updateEndTime(time)
                  }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="endTime"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("endLabel")} *</FormLabel>
              <FormControl>
                <TimeSelect
                  value={field.value}
                  hasSuggestions={!hasDefaultTimes}
                  onChange={field.onChange}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("nameLabel")} *</FormLabel>
            <FormControl>
              <Input
                {...field}
                ref={(input) => {
                  field.ref(input)
                  nameInput.current = input
                }}
                maxLength={100}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  )
}
