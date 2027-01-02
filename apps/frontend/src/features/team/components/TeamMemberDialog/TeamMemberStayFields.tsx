import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Textarea } from "@/components/ui/textarea"

import type { TeamMealOption, TeamTerm } from "@/features/team/api/team"
import {
  FIELD_LABEL_CLASS,
  FIELD_MESSAGE_CLASS,
} from "@/features/team/components/TeamMemberDialog/constants"
import type { MemberFormValues } from "@/features/team/components/TeamMemberDialog/lib/member-form"
import { TeamMealsField } from "@/features/team/components/TeamMemberDialog/TeamMealsField"
import { TeamTermsField } from "@/features/team/components/TeamMemberDialog/TeamTermsField"

/** Step 2 of the add / edit dialog: when the member comes and what they can't eat. */
export function TeamMemberStayFields({
  form,
  terms,
  mealOptions,
  isPending,
  mealsRead,
}: {
  form: UseFormReturn<MemberFormValues>
  terms: TeamTerm[]
  mealOptions: TeamMealOption[]
  isPending: boolean
  /** The restrictions of an edited member arrive after the dialog opens; until then their fields give way. */
  mealsRead: { isMissing: boolean; error: Error | null; retry: () => void }
}) {
  const { t } = useTranslation("team")
  return (
    <>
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
          <TeamMealsField
            form={form}
            mealOptions={mealOptions}
            isPending={isPending}
          />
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
