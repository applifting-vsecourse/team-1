import { useState } from "react"
import { useFormContext } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { FormField, FormItem, FormMessage } from "@/components/ui/form"
import { COMPACT_LIMITS, compactList, FORM_SINGLE_COLUMN_TERMS } from "@/lib/compact-list"
import { cn } from "@/lib/utils"

import type { PublicTerm } from "@/features/application-form/api/publicEvent"
import {
  foldTerms,
  isTermInvalid,
} from "@/features/application-form/components/ParticipantFields/lib/term-selection"
import { TermOption } from "@/features/application-form/components/ParticipantFields/TermOption"
import type { ApplicationFormDraft } from "@/features/application-form/lib/application-form-schema"

/** The terms one participant applies for; a long list is folded. */
export function TermsField({
  index,
  terms,
  isDisabled,
}: {
  index: number
  terms: PublicTerm[]
  isDisabled: boolean | undefined
}) {
  const { t } = useTranslation("applicationForm")
  const { control } = useFormContext<ApplicationFormDraft>()
  const termsMessageId = `participant-${index}-terms-message`
  const [isExpanded, setIsExpanded] = useState(false)
  const { visible: visibleTerms, hiddenCount } = compactList(terms, COMPACT_LIMITS.formSelection)

  return (
    <FormField
      control={control}
      name={`participants.${index}.termIds`}
      render={({ field, fieldState }) => {
        const selected = field.value ?? []
        const { isForcedOpen, isFolded, shownTerms } = foldTerms({
          terms,
          visibleCount: visibleTerms.length,
          isExpanded,
          needsAttention: (termId) =>
            selected.includes(termId) || isTermInvalid(fieldState, termId),
        })
        return (
          <FormItem>
            <fieldset
              className={cn(
                "grid gap-2",
                terms.length > FORM_SINGLE_COLUMN_TERMS && "md:grid-cols-2",
              )}
            >
              <legend className="mb-2 text-2xl font-semibold md:col-span-2">
                {t("form.terms")}
              </legend>
              {shownTerms.map((term) => (
                <TermOption
                  key={term.id}
                  id={`participant-${index}-term-${term.id}`}
                  term={term}
                  isSelected={selected.includes(term.id)}
                  isInvalid={isTermInvalid(fieldState, term.id)}
                  isDisabled={isDisabled}
                  messageId={termsMessageId}
                  onCheckedChange={(isChecked) =>
                    field.onChange(
                      isChecked ? [...selected, term.id] : selected.filter((v) => v !== term.id),
                    )
                  }
                  onBlur={field.onBlur}
                />
              ))}
              {hiddenCount > 0 && !isForcedOpen ? (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="w-full md:col-span-2"
                  aria-expanded={!isFolded}
                  onClick={() => setIsExpanded(!isExpanded)}
                >
                  {isFolded
                    ? t("form.showMoreTerms", { count: hiddenCount })
                    : t("form.showFewerTerms")}
                </Button>
              ) : null}
            </fieldset>
            <FormMessage id={termsMessageId} />
          </FormItem>
        )
      }}
    />
  )
}
