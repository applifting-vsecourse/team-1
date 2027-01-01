import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { termTitle } from "@/lib/term-label"

import type { ApplicationTransport, TransportRole } from "@/features/transport/api/transport"
import { SelectedTransportDetail } from "@/features/transport/components/ApplicationTransport/SelectedTransportDetail"
import { ExceededWarning } from "@/features/transport/components/ExceededWarning"

type TermTransportChoiceProps = {
  term: ApplicationTransport["terms"][number]
  value: string
  onChange: (transportId: string) => void
  exceededBy: number
  writer: TransportRole
  /** A single term needs no visible heading. */
  isHeadingHidden: boolean
}

export function TermTransportChoice({
  term,
  value,
  onChange,
  exceededBy,
  writer,
  isHeadingHidden,
}: TermTransportChoiceProps) {
  const { t } = useTranslation("transport")
  const selected = term.options.find((option) => option.id === value)
  const label = termTitle({ ...term, name: term.termName })

  return (
    <section className="flex flex-col gap-4">
      <h3 className={isHeadingHidden ? "sr-only" : "text-xl font-semibold tracking-tight"}>
        {label}
      </h3>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`transport-${term.termId}`}>{t("choiceLabel")}</Label>
        <Select
          disabled={!term.isEditable}
          value={value}
          onValueChange={onChange}
        >
          <SelectTrigger
            id={`transport-${term.termId}`}
            className="w-full"
          >
            <SelectValue placeholder={t("choicePlaceholder")} />
          </SelectTrigger>
          <SelectContent>
            {term.options.map((option) => (
              <SelectItem
                key={option.id}
                value={option.id}
              >
                {option.kind === "OWN" ? t("own") : option.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {term.isEditable ? null : <p className="text-sm text-muted-foreground">{t("closed")}</p>}
      <ExceededWarning count={exceededBy} />
      {selected && (selected.departureAt || selected.instructions) ? (
        <SelectedTransportDetail
          option={selected}
          writer={writer}
        />
      ) : null}
    </section>
  )
}
