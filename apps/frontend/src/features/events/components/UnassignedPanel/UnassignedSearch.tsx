import { Search } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Input } from "@/components/ui/input"

export function UnassignedSearch({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  const { t } = useTranslation("events")
  return (
    <div className="relative border-t border-border px-3 py-2">
      <Search
        className="pointer-events-none absolute top-1/2 left-5.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        type="search"
        aria-label={t("roomAssignments.searchPeopleLabel")}
        placeholder={t("roomAssignments.searchPeoplePlaceholder")}
        className="h-9 pl-8 sm:max-w-80"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
    </div>
  )
}
