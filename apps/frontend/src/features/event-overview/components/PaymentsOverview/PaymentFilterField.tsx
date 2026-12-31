import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

/** One filter: in the toolbar its name is the field's prefix, in the bottom sheet a label above it. */
export function PaymentFilterField<Value extends string>({
  id,
  label,
  isSheet,
  value,
  options,
  onChange,
}: {
  id: string
  label: string
  isSheet: boolean
  value: Value
  options: { value: Value; name: string }[]
  onChange: (value: Value) => void
}) {
  return (
    <div className={isSheet ? "flex flex-col gap-2" : undefined}>
      {isSheet ? <Label htmlFor={id}>{label}</Label> : null}
      <Select
        value={value}
        onValueChange={(next) => onChange(next as Value)}
      >
        {isSheet ? (
          <SelectTrigger
            id={id}
            className="w-full"
          >
            <SelectValue />
          </SelectTrigger>
        ) : (
          <ToolbarSelectTrigger
            id={id}
            label={label}
            isAll={value === "ALL"}
          />
        )}
        <SelectContent>
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
            >
              {option.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
