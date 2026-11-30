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
export const sectionMenuItemClassName = "min-h-11 px-3 text-base"

// Figma (Design system v2): F6 · Panel sekce akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27922-126549 (menu ⋯ na mobilu 27926-126864)
/**
 * The actions at the end of an event section's toolbar: secondary (outline) first, the one primary
 * last. Below `lg` the secondary actions move into a „⋯“ menu next to the primary (`menu` holds the
 * same actions as `DropdownMenuItem`s); a section without a primary keeps its secondary in sight.
 */
export function SectionActions({
  primary,
  secondary,
  menu,
  className,
}: {
  primary?: ReactNode
  secondary?: ReactNode
  menu?: ReactNode
  className?: string
}) {
  const { t } = useTranslation("common")
  const hasMenu = Boolean(primary && secondary && menu)
  return (
    <div className={cn("flex items-center justify-end gap-2 lg:ml-auto print:hidden", className)}>
      {secondary ? (
        <div className={cn("flex items-center gap-2", hasMenu && "max-lg:hidden")}>{secondary}</div>
      ) : null}
      {hasMenu ? (
        // Not modal: an item may open a dialog, which a modal menu would leave without pointer events.
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon-lg"
              className="lg:hidden"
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
      {primary}
    </div>
  )
}
