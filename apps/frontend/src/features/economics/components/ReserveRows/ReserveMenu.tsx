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

import type { Reserve } from "@/features/economics/api/costs"

import type { ReserveActions } from "./reserveRows"

export function ReserveMenu({
  actions,
  reserve,
  className,
  hasDraw = false,
}: {
  actions: ReserveActions
  reserve: Reserve
  className?: string
  /** On a phone the row has no „+“, so recording is in the menu. */
  hasDraw?: boolean
}) {
  const { t } = useTranslation("economics")
  const name = t("reserve.title")

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          data-reserve-menu
          variant="ghost"
          size="icon-sm"
          className={className}
          aria-label={t("actions.menu", { name })}
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel className={rowMenuLabelClassName}>{name}</DropdownMenuLabel>
        {reserve.closed ? (
          <DropdownMenuItem
            className={rowMenuItemClassName}
            onSelect={() => {
              actions.onSetClosed(false)
            }}
          >
            {t("reserve.reopen")}
          </DropdownMenuItem>
        ) : (
          <>
            {hasDraw ? (
              <DropdownMenuItem
                data-reserve-record
                className={rowMenuItemClassName}
                onSelect={actions.onDraw}
              >
                {t("expense.record")}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              className={rowMenuItemClassName}
              onSelect={actions.onEdit}
            >
              {t("reserve.edit")}
            </DropdownMenuItem>
            <DropdownMenuItem
              className={rowMenuItemClassName}
              onSelect={() => {
                actions.onSetClosed(true)
              }}
            >
              {t("reserve.close")}
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          className={rowMenuDeleteClassName}
          onSelect={actions.onDelete}
        >
          {t("reserve.delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
