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
            <span className="flex items-center gap-2">
              {/* The list wraps even a name without spaces; the field has one line, so there it is cut off. */}
              <span className="min-w-0 wrap-anywhere in-data-[slot=select-trigger]:truncate">
                {termDatesLine({ ...item, name: item.termName })}
              </span>
              {/* The same `exceededBy` the card of the overview counts, so the two cannot differ.
                  No tooltip: a select cannot hold a second control. */}
              {item.transports.some(({ exceededBy }) => exceededBy > 0) && (
                <TriangleAlert
                  role="img"
                  aria-label={t("termExceeded")}
                  className="size-4 shrink-0 text-field-error"
                />
              )}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
