import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { CheckboxRow } from "@/components/molecules/CheckboxRow"
import { FormField, FormItem, FormLabel } from "@/components/ui/form"

import type { TeamMealOption } from "@/features/team/api/team"
import { FIELD_LABEL_CLASS } from "@/features/team/components/TeamMemberDialog/constants"
import type { MemberFormValues } from "@/features/team/components/TeamMemberDialog/lib/member-form"
import { toggleId } from "@/features/team/components/TeamMemberDialog/lib/toggle-id"

export function TeamMealsField({
  form,
  mealOptions,
  isPending,
}: {
  form: UseFormReturn<MemberFormValues>
  mealOptions: TeamMealOption[]
  isPending: boolean
}) {
  const { t } = useTranslation("team")

  return (
    <FormField
      control={form.control}
      name="mealOptionIds"
      render={({ field }) => {
        // Keep the field registered: the member can already have an option missing from a stale list.
        if (mealOptions.length === 0) return <></>
        return (
          <FormItem>
            <FormLabel className={FIELD_LABEL_CLASS}>{t("form.meals")}</FormLabel>
            <div className="flex flex-col">
              {mealOptions.map((option) => (
                <CheckboxRow
                  key={option.id}
                  id={`team-meal-${option.id}`}
                  label={option.name}
                  checked={field.value.includes(option.id)}
                  disabled={isPending}
                  onCheckedChange={(checked) =>
                    field.onChange(toggleId(field.value, option.id, checked === true))
                  }
                />
              ))}
            </div>
          </FormItem>
        )
      }}
    />
  )
}
