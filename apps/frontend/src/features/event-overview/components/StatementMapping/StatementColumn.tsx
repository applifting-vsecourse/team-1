import { useId } from "react"
import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import type {
  StatementColumns,
  StatementPreview,
} from "@/features/event-overview/api/bankStatements"

type Props = {
  field: keyof StatementColumns
  preview: StatementPreview
  columns: Partial<StatementColumns>
  isPending: boolean
  isSubmitted: boolean
  onChange: (value: number | undefined) => void
}

export function StatementColumn({
  field,
  preview,
  columns,
  isPending,
  isSubmitted,
  onChange,
}: Props) {
  const { t } = useTranslation("eventOverview", { keyPrefix: "bankStatement.mapping" })
  const id = useId()
  const selected = columns[field]
  const isRequired = field === "date" || field === "amount" || field === "variableSymbol"
  const isInvalid = isSubmitted && isRequired && selected === undefined
  const samples =
    selected === undefined
      ? "–"
      : preview.rows.map((row) => (row[selected]?.trim() ? row[selected] : "–")).join("  ·  ")
  return (
    <div
      data-slot="form-item"
      className="grid min-w-0 items-center gap-2 px-4 pb-5 md:grid-cols-[1fr_1.6fr_1.8fr] md:gap-6 md:border-b md:px-6 md:py-3"
    >
      <Label
        htmlFor={id}
        className="inline text-sm md:text-base md:font-normal"
      >
        {t(field)}
        {!isRequired && <span className="text-muted-foreground"> {t("optional")}</span>}
      </Label>
      <div className="min-w-0 space-y-2">
        <Select
          value={selected?.toString() ?? ""}
          onValueChange={(value) => onChange(value === "none" ? undefined : Number(value))}
          disabled={isPending}
        >
          <SelectTrigger
            id={id}
            aria-required={isRequired}
            aria-invalid={isInvalid}
            aria-describedby={isInvalid ? id + "-error" : undefined}
          >
            <SelectValue placeholder={t("choose")}>
              <span className="block min-w-0 truncate">
                {selected === undefined ? null : preview.headers[selected]}
              </span>
            </SelectValue>
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value="none">{t("none")}</SelectItem>
            {preview.headers.map((header, index) => (
              <SelectItem
                key={index}
                value={String(index)}
                textValue={header}
                disabled={selected !== index && Object.values(columns).includes(index)}
                className="text-sm *:last:w-full *:last:min-w-0 *:last:justify-between"
              >
                <span className="min-w-0 wrap-anywhere">{header || "–"}</span>
                <span className="max-w-1/2 truncate text-end text-muted-foreground">
                  {preview.rows[0]?.[index]}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {isInvalid && (
          <p
            id={id + "-error"}
            className="text-sm text-field-error"
          >
            {t(`required.${field}`)}
          </p>
        )}
      </div>
      <p className="text-sm wrap-anywhere max-md:text-muted-foreground">
        <span className="md:hidden">{t("sample")} </span>
        {samples}
      </p>
    </div>
  )
}
