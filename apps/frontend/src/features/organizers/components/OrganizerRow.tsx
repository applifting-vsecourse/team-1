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
import { cn } from "@/lib/utils"

export type RowAction = {
  label: string
  icon: LucideIcon
  onSelect: () => void
  /** Red in the menu: only removing a person is drawn that way. */
  isDestructive?: boolean
}

export type OrganizerEntry = {
  key: string
  name?: string
  email: string
  isYou?: boolean
  status: ReactNode
  action?: RowAction
}

/**
 * One person as a stacked block with a „⋯“ menu; the table takes over from `md`. An invitation has
 * no name yet, so its e-mail is the title.
 */
// Figma (Design system v2): #11 / Organizátoři · nabídka ⋯ u organizátora / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-238585
export function OrganizerRow({ name, email, isYou = false, status, action }: OrganizerEntry) {
  const { t } = useTranslation("organizers")

  return (
    <li className="relative flex flex-col gap-1 py-3 pr-13 pl-4">
      <p className={cn("min-w-0 font-semibold wrap-anywhere", !name && "hidden")}>
        {name}
        {isYou ? (
          <span className="ml-1.5 font-normal text-muted-foreground">{t("you")}</span>
        ) : null}
      </p>
      <p
        className={cn(
          "min-w-0 text-sm wrap-anywhere text-muted-foreground",
          !name && "text-base font-semibold text-foreground",
        )}
      >
        {email}
      </p>
      <div className="pt-1">{status}</div>
      {action ? (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-lg"
              className="absolute top-3 right-2 text-muted-foreground"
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
      ) : null}
    </li>
  )
}
