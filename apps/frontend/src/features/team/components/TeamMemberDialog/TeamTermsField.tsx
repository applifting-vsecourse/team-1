import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { CheckboxRow } from "@/components/molecules/CheckboxRow"
import { FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { termDatesLine } from "@/lib/term-label"

import type { TeamTerm } from "@/features/team/api/team"
import {
  FIELD_LABEL_CLASS,
  FIELD_MESSAGE_CLASS,
} from "@/features/team/components/TeamMemberDialog/constants"
import type { MemberFormValues } from "@/features/team/components/TeamMemberDialog/lib/member-form"
import { toggleId } from "@/features/team/components/TeamMemberDialog/lib/toggle-id"

export function TeamTermsField({
  form,
  terms,
  isPending,
}: {
  form: UseFormReturn<MemberFormValues>
  terms: TeamTerm[]
  isPending: boolean
}) {
  const { t } = useTranslation("team")

  return (
    <FormField
      control={form.control}
      name="termIds"
      render={({ field }) => (
        <FormItem>
          <FormLabel className={FIELD_LABEL_CLASS}>{t("form.terms")} *</FormLabel>
          <div className="flex flex-col">
            {terms.map((term) => (
              <CheckboxRow
                key={term.id}
                id={`team-term-${term.id}`}
                label={termDatesLine(term)}
                checked={field.value.includes(term.id)}
                disabled={isPending}
                onCheckedChange={(checked) =>
                  field.onChange(toggleId(field.value, term.id, checked === true))
                }
              />
            ))}
          </div>
          <FormMessage className={FIELD_MESSAGE_CLASS} />
        </FormItem>
      )}
    />
  )
}
