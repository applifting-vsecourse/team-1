import { BedDouble, FilterX } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

/** Nobody asked for individual accommodation yet. */
export function ApplicationsEmptyIndividual({ onClear }: { onClear: () => void }) {
  const { t } = useTranslation("eventOverview")
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
        <BedDouble
          className="size-6"
          aria-hidden="true"
        />
      </span>
      <h2 className="text-lg font-semibold">{t("applications.emptyIndividualTitle")}</h2>
      <Button
        variant="secondary"
        size="lg"
        className="mt-2 border border-border"
        onClick={onClear}
      >
        <FilterX
          className="size-4 shrink-0"
          aria-hidden="true"
        />
        {t("applications.clearSearchAndFilters")}
      </Button>
    </div>
  )
}
