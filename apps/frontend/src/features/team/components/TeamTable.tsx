import { History, Pencil, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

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

// Figma (Design system v2): Organizační tým · Seznam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-24866
// Figma (Design system v2): #1396 Organizační tým · přístupy ke zdravotním údajům / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28427-60836
export function TeamTable({ members, terms, onEdit, onRemove, onHealthAccess }: TeamListProps) {
  const { t } = useTranslation("team")
  return (
    <div className="overflow-hidden rounded-lg border border-border-strong nested:border-border">
      <Table aria-label={t("list.label")}>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">{t("list.name")}</TableHead>
            <TableHead>{t("list.function")}</TableHead>
            <TableHead>{t("list.contact")}</TableHead>
            <TableHead>{t("list.terms")}</TableHead>
            <TableHead>{t("list.bed")}</TableHead>
            <TableHead className="w-px pr-4 text-right">
              <span className="sr-only">{t("list.actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((member) => {
            const rows = termRows(member, terms)
            return (
              <TableRow key={member.id}>
                <TableCell className="pl-4 align-top font-semibold">{member.name}</TableCell>
                <TableCell className="align-top">{member.function}</TableCell>
                <TableCell className="align-top">
                  <div className="flex flex-col">
                    {member.email ? <span>{member.email}</span> : null}
                    {member.phone ? (
                      <span className="text-sm text-muted-foreground">{member.phone}</span>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell className="align-top">
                  {rows.map(({ term }) => (
                    <TermCell
                      key={term.id}
                      term={term}
                    />
                  ))}
                </TableCell>
                <TableCell className="align-top">
                  {rows.map(({ term, roomName }) => (
                    <div
                      key={term.id}
                      className="flex min-h-10 items-center"
                    >
                      <BedLabel roomName={roomName} />
                    </div>
                  ))}
                </TableCell>
                <TableCell className="pr-4 align-top">
                  <div className="flex justify-end gap-1">
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-lg"
                            aria-label={t("list.healthAccess", { name: member.name })}
                            onClick={() => onHealthAccess(member)}
                          >
                            <History aria-hidden />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>{t("list.healthAccessTooltip")}</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-lg"
                      aria-label={t("list.edit", { name: member.name })}
                      onClick={() => onEdit(member)}
                    >
                      <Pencil aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-lg"
                      aria-label={t("list.remove", { name: member.name })}
                      onClick={() => onRemove(member)}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
