import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { type TransportSummary } from "@/features/transport/api/transport"

export function TransportChoice({
  id,
  label,
  value,
  options,
  placeholder,
  isDisabled,
  disabledOptionId,
  onChange,
}: {
  id?: string
  label?: string
  value: string
  options: TransportSummary[]
  placeholder: string
  isDisabled?: boolean
  disabledOptionId?: string
  onChange: (value: string) => void
}) {
  const { t } = useTranslation("transport")
  const selected = options.find((option) => option.id === value)
  return (
    <Select
      value={selected?.id ?? ""}
      onValueChange={onChange}
      disabled={isDisabled}
    >
      <SelectTrigger
        id={id}
        aria-label={label}
        className="px-3 py-2.5"
      >
        <SelectValue placeholder={placeholder}>
          {selected?.kind === "OWN" ? t("own") : selected?.name}
        </SelectValue>
      </SelectTrigger>
      <SelectContent className="md:w-[max(var(--radix-select-trigger-width),24rem)]">
        {options.map((option) => {
          const name = option.kind === "OWN" ? t("own") : option.name
          return (
            <SelectItem
              key={option.id}
              value={option.id}
              disabled={option.id === disabledOptionId}
              textValue={name}
              className="text-sm data-[disabled]:text-muted-foreground data-[disabled]:opacity-100 *:[span]:last:w-full"
            >
              <span className="flex w-full flex-col gap-x-3 gap-y-1 md:flex-row md:items-center md:justify-between">
                <span className="wrap-anywhere">
                  {name}
                  {option.id === disabledOptionId ? ` · ${t("termRoster.alreadySelected")}` : null}
                </span>
                <span className="flex items-center gap-2 text-xs text-muted-foreground">
                  {t("takenValue", { count: option.participantsCount })}
                  {option.capacity === null ? null : ` / ${option.capacity}`}
                  {option.exceededByNextChoice > 0 ? (
                    <Badge variant="warning">{t("termRoster.full")}</Badge>
                  ) : null}
                </span>
              </span>
            </SelectItem>
          )
        })}
      </SelectContent>
    </Select>
  )
}
