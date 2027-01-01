import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export function AddReserveMenu({ onAdd }: { onAdd: () => void }) {
  const { t } = useTranslation(["economics", "common"])
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          data-reserve-toolbar
          className="self-end"
          variant="outline"
          size="icon-lg"
          aria-label={t("common:sectionActions.more")}
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="min-w-56"
      >
        <DropdownMenuItem
          className={sectionMenuItemClassName}
          onSelect={onAdd}
        >
          {t("reserve.add")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
