import { Controller, useWatch, type FieldError, type FieldErrors } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { TermPrice } from "@/components/atoms/MoneyAmount"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { COMPACT_LIMITS, compactList } from "@/lib/compact-list"
import { formatDateRange } from "@/lib/date"
import { termTitle } from "@/lib/term-label"

import { ManualFieldError } from "@/features/event-overview/components/ManualApplicationForm/ManualFieldError"
import {
  manualFieldA11y,
  type ManualApplicationDraft,
  type ManualApplicationFormApi,
  type ManualTermOption,
  type ManualTermStatus,
} from "@/features/event-overview/lib/manual-application"

export function ManualTermsCard({
  form,
  errors,
  terms,
  isExpanded,
  onExpandedChange,
}: {
  form: ManualApplicationFormApi
  errors: FieldErrors<ManualApplicationDraft>
  terms: ManualTermOption[]
  isExpanded: boolean
  onExpandedChange: (isExpanded: boolean) => void
}) {
  const { t } = useTranslation(["eventOverview", "applicationForm"])
  const statuses = useWatch({ control: form.control, name: "statuses" })
  const { visible: initialTerms, hiddenCount } = compactList(terms, COMPACT_LIMITS.formSummary)
  const hasHiddenSelection = terms.slice(initialTerms.length).some(({ id }) => statuses[id])
  const isFolded = hiddenCount > 0 && !isExpanded && !hasHiddenSelection
  const visibleTerms = isFolded ? initialTerms : terms
  // The record of statuses is one field; its error is the record's own, not one of a term.
  const termsError = (errors.statuses as FieldError | undefined)?.message
  return (
    <Card className="gap-4 p-4 md:p-6">
      <h3 className="text-2xl font-bold tracking-tight">{t("manual.terms")}</h3>
      <p className="text-muted-foreground">{t("manual.termsHint")}</p>
      <Controller
        control={form.control}
        name="statuses"
        render={({ field }) => (
          <>
            {visibleTerms.map((term, index) => (
              <div
                key={term.id}
                data-slot="form-item"
                className="space-y-2"
              >
                <Label htmlFor={`manual-term-${term.id}`}>
                  {termTitle(term)} ·{" "}
                  {formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })} ·{" "}
                  <TermPrice amountCzk={term.priceCzk} />
                </Label>
                <Select
                  value={field.value[term.id] ?? "UNSELECTED"}
                  onValueChange={(value) =>
                    field.onChange({
                      ...field.value,
                      [term.id]: value === "UNSELECTED" ? undefined : (value as ManualTermStatus),
                    })
                  }
                >
                  <SelectTrigger
                    id={`manual-term-${term.id}`}
                    className="w-full"
                    {...(index === 0
                      ? { ref: field.ref, ...manualFieldA11y(errors, "statuses", "terms") }
                      : {})}
                  >
                    <SelectValue placeholder={t("manual.chooseStatus")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="UNSELECTED">{t("manual.termNotSelected")}</SelectItem>
                    <SelectItem value="CONFIRMED">{t("manual.statusConfirmed")}</SelectItem>
                    <SelectItem value="WAITLISTED">{t("manual.statusWaitlisted")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ))}
          </>
        )}
      />
      <ManualFieldError
        id="manual-terms-error"
        message={termsError}
      />
      {hiddenCount > 0 && !hasHiddenSelection ? (
        <Button
          type="button"
          variant="outline"
          size="lg"
          aria-expanded={!isFolded}
          onClick={() => onExpandedChange(isFolded)}
        >
          {isFolded
            ? t("form.showMoreTerms", { ns: "applicationForm", count: hiddenCount })
            : t("form.showFewerTerms", { ns: "applicationForm" })}
        </Button>
      ) : null}
    </Card>
  )
}
