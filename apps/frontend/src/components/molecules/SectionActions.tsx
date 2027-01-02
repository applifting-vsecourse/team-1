import type { ReactNode } from "react"
import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

/** A `DropdownMenuItem` in the „⋯“ menu: 44 px like the rest of the toolbar. */
export const sectionMenuItemClassName = "min-h-control px-3 text-base"

// Figma (Design system v2): F6 · Panel sekce akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27922-126549 (menu ⋯ na mobilu 27926-126864)
// Phone row (2026-11-29): https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27923-126659
/**
 * The actions at the end of an event section's toolbar: secondary (outline) first, the one primary
 * last. Below `lg` the actions span the row: the primary grows and the secondary actions move into a
 * „⋯“ menu at the end of the row (`menu` holds the same actions as `DropdownMenuItem`s), like the
 * filter icon after the search; a section without a primary keeps its secondary in sight, sharing
 * the row. When `hasDesktopMenu` is set, the menu follows the primary on desktop too.
 */
export function SectionActions({
  primary,
  secondary,
  pinnedSecondary,
  menu,
  hasDesktopMenu = false,
  shouldStackOnMobile = false,
  className,
}: {
  primary?: ReactNode
  secondary?: ReactNode
  /** Secondary action shown next to the primary even below lg. */
  pinnedSecondary?: ReactNode
  menu?: ReactNode
  hasDesktopMenu?: boolean
  /** Keep all actions visible in separate rows when the design calls for a vertical toolbar. */
  shouldStackOnMobile?: boolean
  className?: string
}) {
  const { t } = useTranslation("common")
  const hasMenu = Boolean(
    menu && (shouldStackOnMobile ? hasDesktopMenu : primary && (hasDesktopMenu || secondary)),
  )
  return (
    <div
      className={cn(
        "flex w-full items-center gap-2 lg:ml-auto lg:w-auto lg:justify-end print:hidden",
        shouldStackOnMobile && "max-lg:flex-col max-lg:items-stretch",
        className,
      )}
    >
      {pinnedSecondary ? (
        <div className="flex min-w-0 max-lg:flex-1 max-lg:*:w-full">{pinnedSecondary}</div>
      ) : null}
      {secondary ? (
        <div
          className={cn(
            "flex items-center gap-2",
            shouldStackOnMobile
              ? "max-lg:flex-col max-lg:items-stretch"
              : "max-lg:flex-1 max-lg:*:flex-1",
            hasMenu && !shouldStackOnMobile && "max-lg:hidden",
          )}
        >
          {secondary}
        </div>
      ) : null}
      {primary ? (
        <div className={cn("flex max-lg:flex-1 max-lg:*:w-full", pinnedSecondary && "min-w-0")}>
          {primary}
        </div>
      ) : null}
      {hasMenu ? (
        // Not modal: an item may open a dialog, which a modal menu would leave without pointer events.
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon-lg"
              className={cn(
                "shrink-0",
                !hasDesktopMenu && "lg:hidden",
                shouldStackOnMobile && "max-lg:self-end",
              )}
              aria-label={t("sectionActions.more")}
            >
              <Ellipsis aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="min-w-56"
          >
            {menu}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  )
}
