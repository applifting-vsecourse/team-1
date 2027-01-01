import { useRef } from "react"
import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import { formatDay } from "@/features/program/lib/days"

export type CopyDayAction = (day: string, trigger: HTMLButtonElement) => void

// Figma v2: Menu dne · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27773-125728 (360 px: 27775-8558)
export function ProgramDayMenu({
  day,
  canCopy,
  onCopy,
  isCompact = false,
}: {
  day: string
  canCopy: boolean
  onCopy: CopyDayAction
  isCompact?: boolean
}) {
  const { t } = useTranslation("program")
  const trigger = useRef<HTMLButtonElement>(null)
  const isOpeningDialog = useRef(false)

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          ref={trigger}
          type="button"
          variant="ghost"
          size={isCompact ? "icon-sm" : "icon-lg"}
          className="ml-auto shrink-0 text-muted-foreground"
          aria-label={t("copyDay.menuLabel", { date: formatDay(day) })}
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        onCloseAutoFocus={(event) => {
          if (isOpeningDialog.current) event.preventDefault()
          isOpeningDialog.current = false
        }}
      >
        <DropdownMenuItem
          disabled={!canCopy}
          onSelect={() => {
            if (!trigger.current) return
            isOpeningDialog.current = true
            onCopy(day, trigger.current)
          }}
        >
          {t("copyDay.open")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
