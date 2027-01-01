import { useState, type ComponentProps } from "react"
import { ChevronDown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Input } from "@/components/ui/input"

import { SUGGESTED_FUNCTIONS } from "@/features/team/components/TeamMemberDialog/lib/team-functions"

type FunctionFieldProps = Omit<ComponentProps<typeof Input>, "onChange" | "value"> & {
  value: string
  onChange: (value: string) => void
}

export function FunctionField({
  value,
  onChange,
  disabled: isDisabled,
  ...props
}: FunctionFieldProps) {
  const { t } = useTranslation("team")
  const [isOpen, setIsOpen] = useState(false)
  return (
    <Collapsible
      open={isOpen && !isDisabled}
      onOpenChange={setIsOpen}
      className="space-y-2"
    >
      <div className="relative">
        <Input
          autoComplete="off"
          className="pr-12"
          disabled={isDisabled}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          {...props}
        />
        <CollapsibleTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={isDisabled}
            aria-label={t("form.functionSuggestions")}
            className="absolute inset-y-0 right-0 h-full w-12 text-muted-foreground data-[state=open]:[&_svg]:rotate-180"
          >
            <ChevronDown
              aria-hidden
              className="size-4"
            />
          </Button>
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent className="rounded-lg border border-border bg-card p-1">
        {SUGGESTED_FUNCTIONS.map((key) => (
          <Button
            key={key}
            type="button"
            variant="ghost"
            className="w-full justify-start text-base font-normal"
            onClick={() => {
              onChange(t(`functions.${key}`))
              setIsOpen(false)
            }}
          >
            {t(`functions.${key}`)}
          </Button>
        ))}
      </CollapsibleContent>
    </Collapsible>
  )
}
