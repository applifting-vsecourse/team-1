import { useTranslation } from "react-i18next"

import { useSpreadsheetExport } from "@/components/molecules/SpreadsheetExportAction"
import { spreadsheetDate, spreadsheetDateTime } from "@/lib/spreadsheet-date"
import { termLine } from "@/lib/term-label"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import {
  APPLICATION_PAYMENT_LABEL,
  APPLICATION_STATUS_LABEL,
} from "@/features/event-overview/lib/application-status-labels"

export function useApplicationsSpreadsheetExport(
  orderedRows: ListedApplication[] | undefined,
  isUnavailable: boolean,
  hasPayments: boolean,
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
          ...(hasPayments
            ? [
                t("spreadsheetExport.paymentStatus", { ns: "common" }),
                t("spreadsheetExport.amountDue", { ns: "common" }),
                t("applications.owed"),
              ]
            : []),
          t("applications.submitted"),
          ...(hasPayments ? [t("termPayment.variableSymbol", { ns: "common" })] : []),
          t("spreadsheetExport.email", { ns: "common" }),
          t("spreadsheetExport.phone", { ns: "common" }),
        ],
        rows: (orderedRows ?? []).map((row) => [
          `${row.firstName} ${row.lastName}`,
          spreadsheetDate(row.birthDate),
          { value: row.terms.map(termLine).join("\n"), wrap: true },
          {
            value: row.terms
              .map((term) => t(`applications.${APPLICATION_STATUS_LABEL[term.status]}`))
              .join("\n"),
            wrap: true,
          },
          ...(hasPayments
            ? [
                t(`applications.${APPLICATION_PAYMENT_LABEL[row.paymentStatus]}`),
                row.amountDueCzk,
                row.amountOwedCzk,
              ]
            : []),
          spreadsheetDateTime(row.submittedAt),
          ...(hasPayments ? [row.variableSymbol] : []),
          row.email,
          row.phone,
        ]),
      },
    ],
    !orderedRows || isUnavailable,
  )
}
