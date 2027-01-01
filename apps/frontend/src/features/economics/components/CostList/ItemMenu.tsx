import { Ellipsis } from "lucide-react"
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

import type { ListedCostItem } from "@/features/economics/api/costs"

import type { CostActions } from "./types"

export function ItemMenu({
  item,
  actions,
  className,
  hasRecord = false,
}: {
  item: ListedCostItem
  actions: CostActions
  className?: string
  /** On a phone the row has no „+“, so recording is in the menu. */
  hasRecord?: boolean
}) {
  const { t } = useTranslation("economics")

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          data-cost-item={item.id}
          variant="ghost"
          size="icon-sm"
          className={className}
          aria-label={t("actions.menu", { name: item.name })}
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {/* The frames name the item above its actions; the closed one's desktop menu has no header. */}
        {item.closed && !hasRecord ? null : (
          <DropdownMenuLabel className={rowMenuLabelClassName}>{item.name}</DropdownMenuLabel>
        )}
        {item.closed ? (
          <DropdownMenuItem
            className={rowMenuItemClassName}
            onSelect={() => {
              actions.onSetClosed(item, false)
            }}
          >
            {t("actions.reopen")}
          </DropdownMenuItem>
        ) : (
          <>
            {hasRecord ? (
              <DropdownMenuItem
                data-cost-record={item.id}
                className={rowMenuItemClassName}
                onSelect={() => {
                  actions.onRecord(item)
                }}
              >
                {t("expense.record")}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              className={rowMenuItemClassName}
              onSelect={() => {
                actions.onEdit(item)
              }}
            >
              {t("actions.edit")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className={rowMenuItemClassName}
              onSelect={() => {
                actions.onSetClosed(item, true)
              }}
            >
              {t("actions.close")}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              className={rowMenuDeleteClassName}
              onSelect={() => {
                actions.onDelete(item)
              }}
            >
              {t("actions.delete")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
