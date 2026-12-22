import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { CheckboxRow } from "@/components/molecules/CheckboxRow"
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Textarea } from "@/components/ui/textarea"
import { termDatesLine } from "@/lib/term-label"

import type { TeamMealOption, TeamTerm } from "@/features/team/api/team"
import { FunctionField } from "@/features/team/components/FunctionField"
import type { MemberFormValues } from "@/features/team/lib/member-form"

const fieldLabel = "data-[error=true]:text-foreground"
const fieldMessage = "text-xs leading-4.5 font-medium"

type TeamMemberFieldsProps = {
  form: UseFormReturn<MemberFormValues>
  terms: TeamTerm[]
  mealOptions: TeamMealOption[]
  isPending: boolean
}

/** The fields of the add / edit dialog, in the order Figma draws them. */
export function TeamMemberFields({ form, terms, mealOptions, isPending }: TeamMemberFieldsProps) {
  const { t } = useTranslation("team")
  return (
    <>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel className={fieldLabel}>{t("form.name")} *</FormLabel>
            <FormControl>
              <Input
                autoComplete="off"
                placeholder={t("form.namePlaceholder")}
                disabled={isPending}
                {...field}
              />
            </FormControl>
            <FormMessage className={fieldMessage} />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="function"
        render={({ field }) => (
          <FormItem>
            <FormLabel className={fieldLabel}>{t("form.function")} *</FormLabel>
            <FormControl>
              <FunctionField
                placeholder={t("form.functionPlaceholder")}
                disabled={isPending}
                {...field}
              />
            </FormControl>
            {form.formState.errors.function ? (
              <FormMessage className={fieldMessage} />
            ) : (
              <FormDescription className={fieldMessage}>{t("form.functionHint")}</FormDescription>
            )}
          </FormItem>
        )}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel className={fieldLabel}>{t("form.email")}</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  autoComplete="off"
                  placeholder={t("form.emailPlaceholder")}
                  disabled={isPending}
                  {...field}
                />
              </FormControl>
              <FormMessage className={fieldMessage} />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel className={fieldLabel}>{t("form.phone")}</FormLabel>
              <FormControl>
                <Input
                  type="tel"
                  autoComplete="off"
                  placeholder={t("form.phonePlaceholder")}
                  disabled={isPending}
                  {...field}
                />
              </FormControl>
            </FormItem>
          )}
        />
      </div>
      <FormField
        control={form.control}
        name="gender"
        render={({ field }) => (
          <FormItem>
            <FormLabel className={fieldLabel}>{t("form.gender")} *</FormLabel>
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
            <FormMessage className={fieldMessage} />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="termIds"
        render={({ field }) => (
          <FormItem>
            <FormLabel className={fieldLabel}>{t("form.terms")} *</FormLabel>
            <div className="flex flex-col">
              {terms.map((term) => (
                <CheckboxRow
                  key={term.id}
                  id={`team-term-${term.id}`}
                  label={termDatesLine(term)}
                  checked={field.value.includes(term.id)}
                  disabled={isPending}
                  onCheckedChange={(checked) =>
                    field.onChange(
                      checked === true
                        ? [...field.value, term.id]
                        : field.value.filter((id) => id !== term.id),
                    )
                  }
                />
              ))}
            </div>
            <FormMessage className={fieldMessage} />
          </FormItem>
        )}
      />
      {mealOptions.length > 0 ? (
        <FormField
          control={form.control}
          name="mealOptionIds"
          render={({ field }) => (
            <FormItem>
              <FormLabel className={fieldLabel}>{t("form.meals")}</FormLabel>
              <div className="flex flex-col">
                {mealOptions.map((option) => (
                  <CheckboxRow
                    key={option.id}
                    id={`team-meal-${option.id}`}
                    label={option.name}
                    checked={field.value.includes(option.id)}
                    disabled={isPending}
                    onCheckedChange={(checked) =>
                      field.onChange(
                        checked === true
                          ? [...field.value, option.id]
                          : field.value.filter((id) => id !== option.id),
                      )
                    }
                  />
                ))}
              </div>
            </FormItem>
          )}
        />
      ) : null}
      <FormField
        control={form.control}
        name="allergies"
        render={({ field }) => (
          <FormItem>
            <FormLabel className={fieldLabel}>{t("form.allergies")}</FormLabel>
            <FormControl>
              <Textarea
                rows={2}
                disabled={isPending}
                {...field}
              />
            </FormControl>
            <FormMessage className={fieldMessage} />
          </FormItem>
        )}
      />
    </>
  )
}
