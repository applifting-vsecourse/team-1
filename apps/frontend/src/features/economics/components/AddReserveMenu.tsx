import { Ellipsis, Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

// The empty desktop view has its primary action outside SectionActions, so its shared menu is hidden.
export function AddReserveMenu({ onAdd }: { onAdd: () => void }) {
  const { t } = useTranslation(["economics", "common"])
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          data-reserve-toolbar
          variant="outline"
          size="icon-lg"
          className="shrink-0 max-lg:size-10!"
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
          <Plus aria-hidden />
          {t("reserve.add")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
