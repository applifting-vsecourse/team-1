import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import type { TeamMember, TeamTerm } from "@/features/team/api/team"
import { BedLabel } from "@/features/team/components/BedLabel"
import { TermCell } from "@/features/team/components/MemberTerms"
import { termRows } from "@/features/team/lib/term-rows"

type TeamListProps = {
  members: TeamMember[]
  terms: TeamTerm[]
  onEdit: (member: TeamMember) => void
  onRemove: (member: TeamMember) => void
  onHealthAccess: (member: TeamMember) => void
}

// Figma (Design system v2): Organizační tým · Seznam · mobil 360 px · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-26958
// Figma (Design system v2): #1396 Organizační tým · menu člena / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28427-61239
export function TeamCards({ members, terms, onEdit, onRemove, onHealthAccess }: TeamListProps) {
  const { t } = useTranslation("team")
  return (
    <ul
      aria-label={t("list.label")}
      className="flex flex-col gap-3"
    >
      {members.map((member) => (
        <li
          key={member.id}
          className="flex flex-col overflow-hidden rounded-lg border border-border-strong bg-card nested:border-border"
        >
          <div className="flex items-start justify-between gap-2 p-3">
            <div className="flex min-w-0 flex-col">
              <span className="text-base font-semibold">{member.name}</span>
              <span className="text-sm text-muted-foreground">{member.function}</span>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  aria-label={t("list.menu", { name: member.name })}
                >
                  <Ellipsis aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  className="min-h-control px-3 text-sm font-semibold"
                  onSelect={() => onEdit(member)}
                >
                  {t("list.editShort")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="min-h-control px-3 text-sm font-semibold"
                  onSelect={() => onHealthAccess(member)}
                >
                  {t("list.healthAccessShort")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  className="min-h-control px-3 text-sm font-semibold"
                  onSelect={() => onRemove(member)}
                >
                  {t("list.removeShort")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <div className="flex flex-col gap-0.5 border-t border-border px-3 py-2.5 text-sm">
            {member.email ? <span className="wrap-anywhere">{member.email}</span> : null}
            {member.phone ? <span>{member.phone}</span> : null}
          </div>
          <div className="flex flex-col divide-y divide-border border-t border-border px-3">
            {termRows(member, terms).map(({ term, roomName }) => (
              <div
                key={term.id}
                className="flex items-center justify-between gap-3 py-1.5"
              >
                <TermCell term={term} />
                <Badge variant={roomName ? "secondary" : "neutral"}>
                  <BedLabel roomName={roomName} />
                </Badge>
              </div>
            ))}
          </div>
        </li>
      ))}
    </ul>
  )
}
