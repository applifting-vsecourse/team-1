import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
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
}

// Figma (Design system v2): Organizační tým · Seznam · mobil 360 px · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-26958
export function TeamCards({ members, terms, onEdit, onRemove }: TeamListProps) {
  const { t } = useTranslation("team")
  return (
    <Card className="gap-0 py-0">
      <ul
        aria-label={t("list.label")}
        className="divide-y divide-border"
      >
        {members.map((member) => (
          <li
            key={member.id}
            className="flex flex-col gap-3 p-4"
          >
            <div className="flex items-start justify-between gap-2">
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
                    className="min-h-control px-3 text-base"
                    onSelect={() => onEdit(member)}
                  >
                    {t("list.editShort")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="min-h-control px-3 text-base"
                    onSelect={() => onRemove(member)}
                  >
                    {t("list.removeShort")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <div className="flex flex-col text-sm">
              {member.email ? <span>{member.email}</span> : null}
              {member.phone ? <span className="text-muted-foreground">{member.phone}</span> : null}
            </div>
            <div className="flex flex-col">
              {termRows(member, terms).map(({ term, roomName }) => (
                <div
                  key={term.id}
                  className="flex items-center justify-between gap-3"
                >
                  <TermCell term={term} />
                  <BedLabel roomName={roomName} />
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}
