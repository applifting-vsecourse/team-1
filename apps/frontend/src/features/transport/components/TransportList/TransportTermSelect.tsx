import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { Select, SelectContent, SelectItem } from "@/components/ui/select"
import { termDatesLine } from "@/lib/term-label"

import type { TermTransport } from "@/features/transport/api/transport"

export function TransportTermSelect({
  terms,
  value,
  onChange,
}: {
  terms: TermTransport[]
  value: string
  onChange: (termId: string) => void
}) {
  const { t } = useTranslation("transport")
  return (
    <Select
      value={value}
      onValueChange={onChange}
    >
      <ToolbarSelectTrigger label={t("termLabel")} />
      <SelectContent>
        {terms.map((item) => (
          <SelectItem
            key={item.termId}
            value={item.termId}
          >
            <span className="flex flex-wrap items-center gap-x-3">
              {termDatesLine({ ...item, name: item.termName })}
              {/* The same `exceededBy` the card of the overview counts, so the two cannot differ.
                  Only in the open list: the field has one line, and the ride below carries the triangle. */}
              {item.transports.some(({ exceededBy }) => exceededBy > 0) && (
                <span className="inline-flex items-center gap-1 whitespace-nowrap in-data-[slot=select-trigger]:hidden">
                  <TriangleAlert
                    aria-hidden
                    className="size-4 text-status-warning"
                  />
                  {t("termExceeded")}
                </span>
              )}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
