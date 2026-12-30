import { useTranslation } from "react-i18next"

import { useSpreadsheetExport } from "@/components/molecules/SpreadsheetExportAction"
import { spreadsheetDate } from "@/lib/spreadsheet-date"

import type { AdminFees } from "@/features/admin-fees/api/adminFees"

/** The overview as a spreadsheet, one row per event, for the period on the screen. */
export function useAdminFeesSpreadsheetExport(
  fees: AdminFees | undefined,
  from: string,
  to: string,
) {
  const { t } = useTranslation("adminFees")

  return useSpreadsheetExport(
    `${t("title")} ${from} – ${to}`,
    () => [
      {
        sheet: t("title"),
        headers: [
          t("export.organization"),
          t("export.event"),
          t("firstTermStart"),
          t("modules"),
          t("participants"),
          t("pricePerParticipant"),
          t("fee"),
          t("free"),
        ],
        rows: (fees?.organizations ?? []).flatMap((organization) =>
          organization.events.map((event) => [
            organization.name,
            event.name,
            spreadsheetDate(event.firstTermStartsOn),
            event.modules.map((line) => t(`module.${line.module}`)).join(", "),
            event.participants,
            event.pricePerParticipantCzk,
            event.feeCzk,
            event.isFree ? t("export.yes") : "",
          ]),
        ),
      },
    ],
    !fees || fees.eventCount === 0,
  )
}
