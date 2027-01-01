import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

import {
  FIELD_LABEL_CLASS,
  FIELD_MESSAGE_CLASS,
} from "@/features/team/components/TeamMemberDialog/constants"
import type { MemberFormValues } from "@/features/team/components/TeamMemberDialog/lib/member-form"

export function TeamGenderField({
  form,
  isPending,
}: {
  form: UseFormReturn<MemberFormValues>
  isPending: boolean
}) {
  const { t } = useTranslation("team")

  return (
    <FormField
      control={form.control}
      name="gender"
      render={({ field }) => (
        <FormItem>
          <FormLabel className={FIELD_LABEL_CLASS}>{t("form.gender")} *</FormLabel>
          <RadioGroup
            value={field.value ?? ""}
            onValueChange={field.onChange}
            disabled={isPending}
            className="flex gap-6"
          >
            {(["FEMALE", "MALE"] as const).map((gender) => (
              <div
                key={gender}
                className="flex min-h-control items-center gap-3"
              >
                <RadioGroupItem
                  id={`team-gender-${gender}`}
                  value={gender}
                />
                <Label
                  htmlFor={`team-gender-${gender}`}
                  className="cursor-pointer text-base font-normal"
                >
                  {t(`gender.${gender}`)}
                </Label>
              </div>
            ))}
          </RadioGroup>
          <FormMessage className={FIELD_MESSAGE_CLASS} />
        </FormItem>
      )}
    />
  )
}
