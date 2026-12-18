import { useState, type ComponentProps } from "react"
import { ChevronDown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Input } from "@/components/ui/input"
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

import { SUGGESTED_FUNCTIONS } from "@/features/team/lib/team-functions"

type FunctionFieldProps = Omit<ComponentProps<typeof Input>, "onChange" | "value"> & {
  value: string
  onChange: (value: string) => void
}

/**
 * The function is free text with suggestions: the chevron opens the usual functions, and anything
 * typed is kept as it is.
 */
export function FunctionField({
  value,
  onChange,
  disabled: isDisabled,
  ...props
}: FunctionFieldProps) {
  const { t } = useTranslation("team")
  const [isOpen, setIsOpen] = useState(false)
  return (
    <Popover
      open={isOpen}
      onOpenChange={setIsOpen}
    >
      <PopoverAnchor asChild>
        <div className="relative">
          <Input
            autoComplete="off"
            className="pr-12"
            disabled={isDisabled}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            {...props}
          />
          <PopoverTrigger asChild>
            <button
              type="button"
              disabled={isDisabled}
              aria-label={t("form.functionSuggestions")}
              className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted-foreground disabled:cursor-not-allowed"
            >
              <ChevronDown
                aria-hidden
                className="size-4"
              />
            </button>
          </PopoverTrigger>
        </div>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) p-1"
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <ul
          role="listbox"
          aria-label={t("form.functionSuggestions")}
        >
          {SUGGESTED_FUNCTIONS.map((key) => {
            const label = t(`functions.${key}`)
            return (
              <li
                key={key}
                role="option"
                aria-selected={label === value}
              >
                <button
                  type="button"
                  className="min-h-control w-full rounded-md px-3 text-left text-base hover:bg-muted"
                  onClick={() => {
                    onChange(label)
                    setIsOpen(false)
                  }}
                >
                  {label}
                </button>
              </li>
            )
          })}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
