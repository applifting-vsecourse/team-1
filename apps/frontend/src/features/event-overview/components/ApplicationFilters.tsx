import { useEffect, useState } from "react"
import { SlidersHorizontal, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { HelpTooltipContent } from "@/components/atoms/HelpTooltipContent"
import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { Tooltip, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

type FilterKey = "status" | "waitlist" | "payment" | "term" | "accommodation" | "document"
type FilterOption = {
  key: FilterKey
  label: string
  all: string
  values: { id: string; name: string }[]
  /** Fixed by the chosen view (waitlist, queue): another value would find nothing. */
  isLocked?: boolean
}

// Figma v2: US-52 filters · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15628-3232; mobile sheet 18186-20765
export function ApplicationFilters({
  filters,
  terms,
  onChange,
  onClear,
  hasPayments,
  hasDocuments,
}: {
  hasPayments: boolean
  hasDocuments: boolean
  filters: ApplicationsSearch
  terms: { id: string; name: string }[]
  onChange: (filters: ApplicationsSearch) => void
  onClear: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const [isOpen, setIsOpen] = useState(false)
  useEffect(() => {
    if (!window.matchMedia) return
    const desktop = window.matchMedia("(min-width: 1024px)")
    const closeOnDesktop = () => {
      if (desktop.matches) setIsOpen(false)
    }
    desktop.addEventListener("change", closeOnDesktop)
    return () => desktop.removeEventListener("change", closeOnDesktop)
  }, [])
  const isStatusLocked = filters.status === "TO_EVALUATE" || filters.status === "WAITLISTED"
  const options: FilterOption[] = [
    { key: "term", label: t("applications.term"), all: t("applications.allTerms"), values: terms },
    {
      key: "status",
      label: t("applications.status"),
      all: t("applications.allStatuses"),
      isLocked: isStatusLocked,
      values: [
        { id: "TO_EVALUATE", name: t("applications.toEvaluate") },
        { id: "CONFIRMED", name: t("applications.confirmed") },
        { id: "WAITLISTED", name: t("applications.waitlisted") },
        { id: "CANCELLED", name: t("applications.cancelled") },
      ],
    },
    // Only in the waitlist view; the card "Náhradníci k vyřešení" opens it set to a free bed.
    ...(filters.status === "WAITLISTED"
      ? [
          {
            key: "waitlist" as const,
            label: t("applications.waitlistFilter"),
            all: t("applications.allWaitlisted"),
            values: [{ id: "FREE_BED", name: t("applications.waitlistFreeBed") }],
          },
        ]
      : []),
    ...(hasPayments
      ? [
          {
            key: "payment" as const,
            label: t("applications.paymentFilter"),
            all: t("applications.allPayments"),
            values: [
              { id: "DEBT", name: t("applications.debt") },
              { id: "NOTHING_DUE", name: t("applications.nothingDue") },
              { id: "UNPAID", name: t("applications.unpaid") },
              { id: "PARTIALLY_PAID", name: t("applications.partial") },
              { id: "PAID", name: t("applications.paid") },
              { id: "OVERPAID", name: t("applications.overpaid") },
            ],
          },
        ]
      : []),
    // Who asked to settle the accommodation individually.
    {
      key: "accommodation",
      label: t("applications.accommodation"),
      all: t("applications.allAccommodation"),
      values: [{ id: "INDIVIDUAL", name: t("applications.accommodationIndividual") }],
    },
    // Who still owes a required document (D-394).
    ...(hasDocuments
      ? [
          {
            key: "document" as const,
            label: t("applications.documents"),
            all: t("applications.allDocuments"),
            values: [{ id: "MISSING", name: t("applications.documentMissing") }],
          },
        ]
      : []),
  ]
  const active = options.flatMap((option) => {
    const value = filters[option.key]
    // A locked filter is part of the view, not something to remove.
    return value && !option.isLocked
      ? [
          {
            key: option.key,
            name: option.values.find((item) => item.id === value)?.name ?? option.label,
          },
        ]
      : []
  })
  const gender = filters.gender
    ? t(filters.gender === "FEMALE" ? "applications.female" : "applications.male")
    : undefined
  const activeCount = active.length + (gender ? 1 : 0)
  const canClear = activeCount > 0 || Boolean(filters.q)
  const remove = (key: keyof ApplicationsSearch) => {
    const next = { ...filters }
    delete next[key]
    onChange(next)
  }
  const chip = (key: keyof ApplicationsSearch, name: string, className?: string) => (
    <Button
      key={key}
      variant="outline"
      size="lg"
      className={className}
      aria-label={t("applications.removeFilter", { filter: name })}
      onClick={() => remove(key)}
    >
      <span className="min-w-0 text-left break-words whitespace-normal">{name}</span>
      <X
        className="size-4 shrink-0"
        aria-hidden="true"
      />
    </Button>
  )
  return (
    // Part of the toolbar row with the search: below lg an icon button next to it, from lg the filters inline.
    <div className="contents">
      <div className="hidden flex-wrap gap-2 lg:flex">
        <FilterFields
          options={options}
          filters={filters}
          onChange={onChange}
          idPrefix="desktop"
        />
      </div>
      <Sheet
        open={isOpen}
        onOpenChange={setIsOpen}
      >
        <SheetTrigger asChild>
          {/* The same icon button with the orange count pill as the events list (DESIGN.md, list filters on a phone). */}
          <Button
            variant="outline"
            size="icon-lg"
            aria-label={
              activeCount > 0
                ? t("applications.filtersCount", { count: activeCount })
                : t("applications.filters")
            }
            className="relative shrink-0 lg:hidden"
          >
            <SlidersHorizontal aria-hidden />
            {activeCount > 0 ? (
              <span
                aria-hidden="true"
                className="absolute -top-2 -right-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-warm px-1.5 text-xs font-semibold text-brand-warm-foreground"
              >
                {activeCount}
              </span>
            ) : null}
          </Button>
        </SheetTrigger>
        <SheetContent
          side="bottom"
          aria-modal="true"
          showCloseButton={false}
          className="max-h-dvh gap-6 overflow-y-auto px-4 py-6"
        >
          <div className="flex items-center justify-between">
            <SheetTitle className="text-lg">{t("applications.filters")}</SheetTitle>
            <SheetClose asChild>
              <Button
                variant="ghost"
                size="icon-lg"
                aria-label={t("applications.closeFilters")}
              >
                <X
                  className="size-5"
                  aria-hidden="true"
                />
              </Button>
            </SheetClose>
          </div>
          <SheetDescription>{t("applications.filtersImmediate")}</SheetDescription>
          <FilterFields
            options={options}
            filters={filters}
            onChange={onChange}
            idPrefix="mobile"
          />
          <Button
            variant="ghost"
            size="lg"
            disabled={!canClear}
            onClick={onClear}
          >
            {t("applications.clear")}
          </Button>
          <SheetClose asChild>
            <Button size="lg">{t("applications.showApplications")}</Button>
          </SheetClose>
        </SheetContent>
      </Sheet>
      {activeCount > 0 && (
        <div
          className="flex basis-full flex-wrap gap-2 lg:hidden"
          role="group"
          aria-label={t("applications.activeFilters")}
        >
          {active.map((filter) => chip(filter.key, filter.name, "h-auto min-h-control max-w-full"))}
          {gender && chip("gender", gender)}
        </div>
      )}
      {gender && chip("gender", gender, "hidden lg:inline-flex")}
      {canClear && (
        <Button
          variant="ghost"
          size="icon-lg"
          className="hidden shrink-0 lg:inline-flex"
          aria-label={t("applications.clear")}
          title={t("applications.clear")}
          onClick={onClear}
        >
          <X
            className="size-5"
            aria-hidden="true"
          />
        </Button>
      )}
    </div>
  )
}

function FilterFields({
  options,
  filters,
  onChange,
  idPrefix,
}: {
  options: FilterOption[]
  filters: ApplicationsSearch
  onChange: (filters: ApplicationsSearch) => void
  idPrefix: string
}) {
  const { t } = useTranslation("eventOverview")
  const isSheet = idPrefix === "mobile"
  return options.map((option) => {
    const select = (
      <Select
        value={filters[option.key] ?? "all"}
        onValueChange={(value) =>
          onChange({
            ...filters,
            [option.key]: value === "all" ? undefined : value,
            // A changed status leaves the free-bed filter of the overview card (it fits waitlisted only).
            ...(option.key === "status" ? { waitlist: undefined } : {}),
          })
        }
      >
        {isSheet ? (
          <SelectTrigger
            id={`${idPrefix}-filter-${option.key}`}
            disabled={option.isLocked}
            aria-describedby={
              option.isLocked ? `${idPrefix}-filter-${option.key}-locked` : undefined
            }
            className="w-full"
          >
            <SelectValue />
          </SelectTrigger>
        ) : (
          // In the toolbar the filter's name is the prefix inside the field, not a label above it (F6).
          <ToolbarSelectTrigger
            label={option.label}
            isAll={!filters[option.key]}
            id={`${idPrefix}-filter-${option.key}`}
            disabled={option.isLocked}
            aria-describedby={
              option.isLocked ? `${idPrefix}-filter-${option.key}-locked` : undefined
            }
          />
        )}
        <SelectContent>
          <SelectItem value="all">{option.all}</SelectItem>
          {option.values.map((value) => (
            <SelectItem
              key={value.id}
              value={value.id}
            >
              {value.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )
    return (
      <div
        key={option.key}
        className="flex min-w-0 flex-col gap-2"
      >
        {isSheet ? (
          <Label htmlFor={`${idPrefix}-filter-${option.key}`}>{option.label}</Label>
        ) : null}
        {option.isLocked ? (
          // A disabled control gets no pointer events, so the tooltip hangs on a wrapper.
          <TooltipProvider>
            {isSheet ? (
              select
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="block">{select}</span>
                </TooltipTrigger>
                <HelpTooltipContent isLong>{t("applications.statusLocked")}</HelpTooltipContent>
              </Tooltip>
            )}
            <span
              id={`${idPrefix}-filter-${option.key}-locked`}
              className={isSheet ? "text-sm text-muted-foreground" : "sr-only"}
            >
              {t("applications.statusLocked")}
            </span>
          </TooltipProvider>
        ) : (
          select
        )}
      </div>
    )
  })
}
