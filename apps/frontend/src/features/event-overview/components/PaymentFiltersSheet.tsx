import type { ReactNode } from "react"
import { SlidersHorizontal, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"

type FilterChip = { key: string; name: string; clear: () => void }

// Figma: F6 / Lišta sekce na mobilu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27923-126659
export function PaymentFiltersSheet({
  children,
  chips,
}: {
  children: ReactNode
  chips: FilterChip[]
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <>
      <Sheet>
        <SheetTrigger asChild>
          <Button
            variant="outline"
            size="icon-lg"
            aria-label={
              chips.length > 0
                ? t("applications.filtersCount", { count: chips.length })
                : t("applications.filters")
            }
            className="relative shrink-0 lg:hidden"
          >
            <SlidersHorizontal aria-hidden />
            {chips.length > 0 ? (
              <span
                aria-hidden="true"
                className="absolute -top-2 -right-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-warm px-1.5 text-xs font-semibold text-brand-warm-foreground"
              >
                {chips.length}
              </span>
            ) : null}
          </Button>
        </SheetTrigger>
        <SheetContent
          side="bottom"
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
                <X aria-hidden />
              </Button>
            </SheetClose>
          </div>
          <SheetDescription>{t("applications.filtersImmediate")}</SheetDescription>
          {children}
        </SheetContent>
      </Sheet>
      {chips.length > 0 ? (
        <div
          className="flex basis-full flex-wrap gap-2 lg:hidden"
          role="group"
          aria-label={t("applications.activeFilters")}
        >
          {chips.map((chip) => (
            <Button
              key={chip.key}
              variant="outline"
              size="lg"
              className="h-auto min-h-control max-w-full"
              aria-label={t("applications.removeFilter", { filter: chip.name })}
              onClick={chip.clear}
            >
              <span className="min-w-0 text-left break-words whitespace-normal">{chip.name}</span>
              <X
                className="size-4 shrink-0"
                aria-hidden="true"
              />
            </Button>
          ))}
        </div>
      ) : null}
    </>
  )
}
