import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import type { FilterOption } from "@/features/event-overview/components/ApplicationFilters/lib/application-filters"

export function ApplicationFilterSelect({
  id,
  option,
  value,
  isSheet,
  onChange,
}: {
  id: string
  option: FilterOption
  value: string | undefined
  /** In the bottom sheet the field has a label above it, in the toolbar its name is a prefix. */
  isSheet: boolean
  onChange: (value: string | undefined) => void
}) {
  return (
    <Select
      value={value ?? "all"}
      onValueChange={(next) => onChange(next === "all" ? undefined : next)}
    >
      {isSheet ? (
        <SelectTrigger
          id={id}
          disabled={option.isLocked}
          aria-describedby={option.isLocked ? `${id}-locked` : undefined}
          className="w-full"
        >
          <SelectValue />
        </SelectTrigger>
      ) : (
        // In the toolbar the filter's name is the prefix inside the field, not a label above it (F6).
        <ToolbarSelectTrigger
          label={option.label}
          isAll={!value}
          id={id}
          disabled={option.isLocked}
          aria-describedby={option.isLocked ? `${id}-locked` : undefined}
        />
      )}
      <SelectContent>
        <SelectItem value="all">{option.all}</SelectItem>
        {option.values.map((item) => (
          <SelectItem
            key={item.id}
            value={item.id}
          >
            {item.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
