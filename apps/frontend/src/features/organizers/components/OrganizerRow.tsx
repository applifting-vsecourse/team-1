import type { ReactNode } from "react"
import { Ellipsis, type LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { LabelTooltip } from "@/components/ui/label-tooltip"
import { cn } from "@/lib/utils"

type RowAction = {
  label: string
  icon: LucideIcon
  onSelect: () => void
  /** Red in the menu: only removing a person is drawn that way. */
  isDestructive?: boolean
}

/**
 * One person: table columns from `md`, a stacked block with a „⋯“ menu below. An invitation has
 * no name yet, so on a phone its e-mail is the title.
 */
// Figma (Design system v2): #11 / Organizátoři · nabídka ⋯ u organizátora / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-238585
export function OrganizerRow({
  name,
  email,
  isYou = false,
  status,
  action,
  className,
}: {
  name?: string
  email: string
  isYou?: boolean
  status: ReactNode
  action?: RowAction
  className?: string
}) {
  const { t } = useTranslation("organizers")

  return (
    <li
      className={cn(
        "relative flex flex-col gap-1 py-3 pr-13 pl-4 md:min-h-16 md:items-center md:px-4 md:py-2",
        className,
      )}
    >
      <p
        className={cn(
          "min-w-0 font-semibold wrap-anywhere md:text-sm",
          !name && "hidden font-normal text-muted-foreground md:block",
        )}
      >
        {name ?? t("noName")}
        {isYou ? (
          <span className="ml-1.5 font-normal text-muted-foreground">{t("you")}</span>
        ) : null}
      </p>
      <p
        className={cn(
          "min-w-0 text-sm wrap-anywhere text-muted-foreground md:font-normal md:text-foreground",
          !name && "text-base font-semibold text-foreground md:text-sm",
        )}
      >
        {email}
      </p>
      <div className="pt-1 md:pt-0">{status}</div>
      {action ? (
        <>
          <div className="hidden md:block">
            <LabelTooltip label={action.label}>
              <Button
                variant="ghost"
                size="icon-lg"
                aria-label={`${action.label}: ${name ?? email}`}
                onClick={action.onSelect}
              >
                <action.icon aria-hidden />
              </Button>
            </LabelTooltip>
          </div>
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-lg"
                className="absolute top-3 right-2 text-muted-foreground md:hidden"
                aria-label={`${t("more")}: ${name ?? email}`}
              >
                <Ellipsis aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-60 p-2"
            >
              <DropdownMenuItem
                className={cn(
                  sectionMenuItemClassName,
                  "min-h-10 gap-3",
                  action.isDestructive &&
                    "text-field-error! focus:text-field-error! *:[svg]:text-field-error!",
                )}
                onSelect={action.onSelect}
              >
                <action.icon
                  aria-hidden
                  className="size-5"
                />
                {action.label}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      ) : null}
    </li>
  )
}
