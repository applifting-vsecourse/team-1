import { Trash2 } from "lucide-react"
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

import type { OrganizerEntry } from "./OrganizerRow"

/** The table from `md`, styled like the other tables of the app. */
// Figma (Design system v2): #11 / Organizátoři · seznam / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-225419
export function OrganizerTable({ entries }: { entries: OrganizerEntry[] }) {
  const { t } = useTranslation("organizers")

  return (
    <Table>
      <TableHeader className="text-xs [&_tr]:border-b-2">
        <TableRow className="hover:bg-card">
          <TableHead className="pr-2 pl-4 font-semibold">{t("columns.name")}</TableHead>
          <TableHead className="px-2 font-semibold">{t("columns.email")}</TableHead>
          <TableHead className="w-52 px-2 font-semibold">{t("columns.status")}</TableHead>
          <TableHead className="w-16 pr-4 pl-2">
            <span className="sr-only">{t("columns.actions")}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map(({ key, name, email, isYou, status, action }) => (
          <TableRow
            key={key}
            className="h-15 hover:bg-accent"
          >
            <TableCell className="pr-2 pl-4 font-semibold wrap-anywhere whitespace-normal">
              {name ?? t("noName")}
              {isYou ? (
                <span className="ml-1.5 font-normal text-muted-foreground">{t("you")}</span>
              ) : null}
            </TableCell>
            <TableCell className="px-2 wrap-anywhere whitespace-normal">{email}</TableCell>
            <TableCell className="px-2">{status}</TableCell>
            <TableCell className="pr-4 pl-2">
              {/* An icon button names itself and gets its tooltip from the Button. */}
              {action ? (
                <Button
                  variant="ghost"
                  size="icon-lg"
                  aria-label={`${action.label}: ${name ?? email}`}
                  tooltip={action.label}
                  onClick={action.onSelect}
                >
                  <action.icon aria-hidden />
                </Button>
              ) : isYou ? (
                <Button
                  variant="ghost"
                  size="icon-lg"
                  disabled
                  aria-label={t("cannotRemoveSelf")}
                  tooltip={t("cannotRemoveSelf")}
                >
                  <Trash2 aria-hidden />
                </Button>
              ) : null}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
