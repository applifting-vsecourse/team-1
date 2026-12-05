import { useTranslation } from "react-i18next"

import { useSpreadsheetExport } from "@/components/molecules/SpreadsheetExportAction"
import { formatDate, formatDateTime } from "@/lib/date"
import { termLine } from "@/lib/term-label"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import {
  APPLICATION_PAYMENT_LABEL,
  APPLICATION_STATUS_LABEL,
} from "@/features/event-overview/lib/application-status-labels"

export function useApplicationsSpreadsheetExport(
  orderedRows: ListedApplication[] | undefined,
  isUnavailable: boolean,
) {
  const { t } = useTranslation(["eventOverview", "common"])

  return useSpreadsheetExport(
    t("applications.title"),
    () => [
      {
        sheet: t("applications.title"),
        headers: [
          t("spreadsheetExport.name", { ns: "common" }),
          t("spreadsheetExport.birthDate", { ns: "common" }),
          t("applications.term"),
          t("spreadsheetExport.applicationStatus", { ns: "common" }),
          t("spreadsheetExport.paymentStatus", { ns: "common" }),
          t("spreadsheetExport.amountDue", { ns: "common" }),
          t("applications.owed"),
          t("applications.submitted"),
          t("termPayment.variableSymbol", { ns: "common" }),
          t("spreadsheetExport.email", { ns: "common" }),
          t("spreadsheetExport.phone", { ns: "common" }),
        ],
        rows: (orderedRows ?? []).map((row) => [
          `${row.firstName} ${row.lastName}`,
          formatDate(row.birthDate),
          { value: row.terms.map(termLine).join("\n"), wrap: true },
          {
            value: row.terms
              .map((term) => t(`applications.${APPLICATION_STATUS_LABEL[term.status]}`))
              .join("\n"),
            wrap: true,
          },
          t(`applications.${APPLICATION_PAYMENT_LABEL[row.paymentStatus]}`),
          row.amountDueCzk,
          row.amountOwedCzk,
          formatDateTime(row.submittedAt),
          row.variableSymbol,
          row.email,
          row.phone,
        ]),
      },
    ],
    !orderedRows || isUnavailable,
  )
}
