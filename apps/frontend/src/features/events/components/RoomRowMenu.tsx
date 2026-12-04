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

type RoomAction = "edit" | "extraBeds" | "delete"

// Figma (Design system v2): #632 · menu řádku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-149050
export function RoomRowMenu({
  name,
  onAction,
}: {
  name: string
  onAction: (action: RoomAction, trigger: HTMLButtonElement) => void
}) {
  const { t } = useTranslation("events")
  const trigger = useRef<HTMLButtonElement>(null)
  const isOpeningDialog = useRef(false)
  const select = (action: RoomAction) => {
    if (!trigger.current) return
    isOpeningDialog.current = true
    onAction(action, trigger.current)
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          ref={trigger}
          type="button"
          variant="ghost"
          size="icon-lg"
          className="text-muted-foreground data-[state=open]:bg-secondary print:hidden"
          aria-label={t("rooms.rowMenu", { name })}
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-50"
        onCloseAutoFocus={(event) => {
          if (isOpeningDialog.current) event.preventDefault()
          isOpeningDialog.current = false
        }}
      >
        <DropdownMenuItem
          className="min-h-control px-3"
          onSelect={() => select("edit")}
        >
          {t("rooms.edit")}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="min-h-control px-3"
          onSelect={() => select("extraBeds")}
        >
          {t("rooms.extraBedsEdit")}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="min-h-control px-3"
          variant="destructive"
          onSelect={() => select("delete")}
        >
          {t("rooms.delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
