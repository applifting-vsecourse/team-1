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
import { cn } from "@/lib/utils"

export function TransportCardMenu({
  name,
  hasCapacity,
  canPrint,
  isPrintPreparing,
  onPrint,
  onEdit,
  onDelete,
}: {
  name: string
  hasCapacity: boolean
  canPrint: boolean
  isPrintPreparing: boolean
  onPrint: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const { t } = useTranslation("transport")

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label={t("actionsOf", { name })}
          className={cn(
            "z-10 col-start-2 row-start-1 text-muted-foreground",
            hasCapacity ? "lg:col-start-4" : "lg:col-start-3",
          )}
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-60"
      >
        <DropdownMenuItem
          className={sectionMenuItemClassName}
          onSelect={onEdit}
        >
          {t("editAction")}
        </DropdownMenuItem>
        {canPrint && (
          <DropdownMenuItem
            className={sectionMenuItemClassName}
            disabled={isPrintPreparing}
            onSelect={onPrint}
          >
            {t("printChecklist.action")}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          className={sectionMenuItemClassName}
          variant="destructive"
          onSelect={onDelete}
        >
          {t("deleteAction")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
