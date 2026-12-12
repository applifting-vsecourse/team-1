import { Search } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem } from "@/components/ui/select"
import { termTitle } from "@/lib/term-label"

import {
  ALL_OVERPAYMENT_TERMS,
  type TermOption,
} from "@/features/event-overview/lib/overpayment-selection"

// Figma (Design system v2): Přeplatky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28229-87251 (360 px: 28229-87725)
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
  return (
    <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center">
      <div className="relative min-w-0">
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
      <Select
        value={termId}
        onValueChange={onTermChange}
      >
        <ToolbarSelectTrigger
          label={t("overpayments.term")}
          isAll={termId === ALL_OVERPAYMENT_TERMS}
        />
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
