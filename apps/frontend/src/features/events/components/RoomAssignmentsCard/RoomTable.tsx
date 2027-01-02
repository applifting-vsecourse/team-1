import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table"

/** The desktop table of the rooms; `children` are its rows. */
export function RoomTable({ children }: { children: ReactNode }) {
  const { t } = useTranslation("events")
  return (
    <div className="hidden overflow-hidden rounded-lg border border-border-strong lg:block nested:border-border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">{t("roomAssignments.roomColumn")}</TableHead>
            <TableHead>{t("roomAssignments.participantsAndTeamColumn")}</TableHead>
            <TableHead>{t("rooms.capacityColumn")}</TableHead>
            <TableHead>{t("roomAssignments.occupancyColumn")}</TableHead>
            <TableHead className="w-px pr-4">
              <span className="sr-only">{t("rooms.actionsColumn")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>{children}</TableBody>
      </Table>
    </div>
  )
}
