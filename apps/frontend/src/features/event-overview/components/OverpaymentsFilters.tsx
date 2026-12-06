import type { ReactNode } from "react"
import { Search } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { termTitle } from "@/lib/term-label"

import { PaymentFiltersSheet } from "@/features/event-overview/components/PaymentFiltersSheet"
import {
  ALL_OVERPAYMENT_TERMS,
  type TermOption,
} from "@/features/event-overview/lib/overpayment-selection"

// Figma: F6 / Lišta sekce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27922-126549 (360 px: 27923-126659)
export function OverpaymentsFilters({
  search,
  isFiltered,
  termId,
  terms,
  onSearchChange,
  onTermChange,
  onClear,
}: {
  search: string
  isFiltered: boolean
  termId: string
  terms: TermOption[]
  onSearchChange: (value: string) => void
  onTermChange: (value: string) => void
  onClear: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const selectedTerm = terms.find((term) => term.id === termId)
  const termLabel = t("overpayments.term")
  const termSelect = (trigger: ReactNode) => (
    <Select
      value={termId}
      onValueChange={onTermChange}
    >
      {trigger}
      <SelectContent>
        <SelectItem value={ALL_OVERPAYMENT_TERMS}>{t("overpayments.allTerms")}</SelectItem>
        {terms.map((term) => (
          <SelectItem
            key={term.id}
            value={term.id}
          >
            {termTitle(term)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-0 flex-1 lg:flex-none">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          aria-label={t("overpayments.search")}
          placeholder={t("overpayments.search")}
          className="h-control w-full py-0 pl-control lg:w-72"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </div>
      <div className="hidden lg:block">
        {termSelect(
          <ToolbarSelectTrigger
            label={termLabel}
            isAll={termId === ALL_OVERPAYMENT_TERMS}
          />,
        )}
      </div>
      <PaymentFiltersSheet
        chips={
          selectedTerm
            ? [
                {
                  key: "term",
                  name: termTitle(selectedTerm),
                  clear: () => onTermChange(ALL_OVERPAYMENT_TERMS),
                },
              ]
            : []
        }
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="sheet-overpayments-term">{termLabel}</Label>
          {termSelect(
            <SelectTrigger
              id="sheet-overpayments-term"
              className="w-full"
            >
              <SelectValue />
            </SelectTrigger>,
          )}
        </div>
      </PaymentFiltersSheet>
      {isFiltered ? (
        <div className="basis-full lg:basis-auto">
          <Button
            variant="link"
            className="h-auto min-h-control p-0"
            onClick={onClear}
          >
            {t("overpayments.clear")}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
