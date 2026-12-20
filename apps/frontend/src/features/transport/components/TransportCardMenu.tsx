import { Ellipsis, Pencil, Printer, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import {
  rowMenuDeleteClassName,
  rowMenuItemClassName,
  rowMenuLabelClassName,
} from "@/components/molecules/rowMenuClassNames"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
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
        <DropdownMenuLabel className={cn(rowMenuLabelClassName, "wrap-anywhere")}>
          {name}
        </DropdownMenuLabel>
        {canPrint && (
          <>
            <DropdownMenuItem
              className={rowMenuItemClassName}
              disabled={isPrintPreparing}
              onSelect={onPrint}
            >
              <Printer aria-hidden />
              {t("printChecklist.action")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem
          className={rowMenuItemClassName}
          onSelect={onEdit}
        >
          <Pencil aria-hidden />
          {t("editAction")}
        </DropdownMenuItem>
        <DropdownMenuItem
          className={rowMenuDeleteClassName}
          variant="destructive"
          onSelect={onDelete}
        >
          <Trash2 aria-hidden />
          {t("deleteAction")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
