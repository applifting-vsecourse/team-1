import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { GENDERS } from "@/lib/participant-schema"

import { GenderHelp } from "@/features/application-form/components/ParticipantFields/GenderHelp"
import type { ApplicationFormDraft } from "@/features/application-form/lib/application-form-schema"

export function GenderField({ index }: { index: number }) {
  const { t } = useTranslation("applicationForm")
  const { control } = useFormContext<ApplicationFormDraft>()
  return (
    <FormField
      control={control}
      name={`participants.${index}.gender`}
      render={({ field }) => (
        <FormItem>
          <div className="flex h-5 items-center gap-1">
            <FormLabel>{t("form.gender")}</FormLabel>
            <GenderHelp index={index} />
          </div>
          <Select
            value={field.value ?? ""}
            onValueChange={field.onChange}
          >
            <FormControl>
              <SelectTrigger
                className="w-full"
                onBlur={field.onBlur}
              >
                <SelectValue placeholder={t("form.genderPlaceholder")} />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {GENDERS.map((gender) => (
                <SelectItem
                  key={gender}
                  value={gender}
                >
                  {gender === "FEMALE" ? t("form.genderFemale") : t("form.genderMale")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex flex-col">
            <FormMessage className="text-xs leading-4.5 font-medium" />
          </div>
        </FormItem>
      )}
    />
  )
}
