import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

import type { TeamMealOption, TeamTerm } from "@/features/team/api/team"
import {
  FIELD_LABEL_CLASS,
  FIELD_MESSAGE_CLASS,
} from "@/features/team/components/TeamMemberDialog/constants"
import { FunctionField } from "@/features/team/components/TeamMemberDialog/FunctionField"
import type { MemberFormValues } from "@/features/team/components/TeamMemberDialog/lib/member-form"
import { TeamGenderField } from "@/features/team/components/TeamMemberDialog/TeamGenderField"
import { TeamMealsField } from "@/features/team/components/TeamMemberDialog/TeamMealsField"
import { TeamTermsField } from "@/features/team/components/TeamMemberDialog/TeamTermsField"

type TeamMemberFieldsProps = {
  form: UseFormReturn<MemberFormValues>
  terms: TeamTerm[]
  mealOptions: TeamMealOption[]
  isPending: boolean
  /** The restrictions of an edited member arrive after the dialog opens; until then their fields give way. */
  mealsRead: { isMissing: boolean; error: Error | null; retry: () => void }
}

/** The fields of the add / edit dialog, in the order Figma draws them. */
export function TeamMemberFields({
  form,
  terms,
  mealOptions,
  isPending,
  mealsRead,
}: TeamMemberFieldsProps) {
  const { t } = useTranslation("team")
  return (
    <>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel className={FIELD_LABEL_CLASS}>{t("form.name")} *</FormLabel>
            <FormControl>
              <Input
                autoComplete="off"
                placeholder={t("form.namePlaceholder")}
                disabled={isPending}
                {...field}
              />
            </FormControl>
            <FormMessage className={FIELD_MESSAGE_CLASS} />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="function"
        render={({ field }) => (
          <FormItem>
            <FormLabel className={FIELD_LABEL_CLASS}>{t("form.function")} *</FormLabel>
            <FormControl>
              <FunctionField
                placeholder={t("form.functionPlaceholder")}
                disabled={isPending}
                {...field}
              />
            </FormControl>
            {form.formState.errors.function ? (
              <FormMessage className={FIELD_MESSAGE_CLASS} />
            ) : (
              <FormDescription className={FIELD_MESSAGE_CLASS}>
                {t("form.functionHint")}
              </FormDescription>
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
              <FormLabel className={FIELD_LABEL_CLASS}>{t("form.email")}</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  autoComplete="off"
                  placeholder={t("form.emailPlaceholder")}
                  disabled={isPending}
                  {...field}
                />
              </FormControl>
              <FormMessage className={FIELD_MESSAGE_CLASS} />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel className={FIELD_LABEL_CLASS}>{t("form.phone")}</FormLabel>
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
      <TeamGenderField
        form={form}
        isPending={isPending}
      />
      <TeamTermsField
        form={form}
        terms={terms}
        isPending={isPending}
      />
      {mealsRead.isMissing ? (
        mealsRead.error ? (
          <ErrorState
            title={t("form.mealsErrorTitle")}
            error={mealsRead.error}
            onRetry={mealsRead.retry}
          />
        ) : (
          <LoadingState />
        )
      ) : (
        <>
          {mealOptions.length > 0 ? (
            <TeamMealsField
              form={form}
              mealOptions={mealOptions}
              isPending={isPending}
            />
          ) : null}
          <FormField
            control={form.control}
            name="allergies"
            render={({ field }) => (
              <FormItem>
                <FormLabel className={FIELD_LABEL_CLASS}>{t("form.allergies")}</FormLabel>
                <FormControl>
                  <Textarea
                    rows={2}
                    disabled={isPending}
                    {...field}
                  />
                </FormControl>
                <FormMessage className={FIELD_MESSAGE_CLASS} />
              </FormItem>
            )}
          />
        </>
      )}
    </>
  )
}
