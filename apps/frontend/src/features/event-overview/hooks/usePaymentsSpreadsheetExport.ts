import { useTranslation } from "react-i18next"

import { useSpreadsheetExport } from "@/components/molecules/SpreadsheetExportAction"
import { spreadsheetDate } from "@/lib/spreadsheet-date"
import { termLine } from "@/lib/term-label"

import type { PaymentOverviewEntry } from "@/features/event-overview/api/paymentOverview"
import { getDisplayedPaymentStatus } from "@/features/event-overview/lib/payment-overview-status"

export function usePaymentsSpreadsheetExport(entries: PaymentOverviewEntry[]) {
  const { t } = useTranslation(["eventOverview", "common"])

  return useSpreadsheetExport(t("paymentsOverview.title"), () => [
    {
      sheet: t("paymentsOverview.title"),
      headers: [
        t("paymentsOverview.participant"),
        t("spreadsheetExport.applicationNumber", { ns: "common" }),
        t("termPayment.variableSymbol", { ns: "common" }),
        t("paymentsOverview.term"),
        t("paymentsOverview.statusFilter"),
        t("spreadsheetExport.amountDue", { ns: "common" }),
        t("spreadsheetExport.amountReceived", { ns: "common" }),
        t("paymentsOverview.debt"),
        t("paymentsOverview.dueOn"),
        t("spreadsheetExport.reminders", { ns: "common" }),
        t("spreadsheetExport.lastReminder", { ns: "common" }),
        t("spreadsheetExport.email", { ns: "common" }),
        t("spreadsheetExport.phone", { ns: "common" }),
      ],
      rows: entries.map((entry) => {
        const statusText = t(`paymentsOverview.statuses.${getDisplayedPaymentStatus(entry)}`)
        return [
          `${entry.firstName} ${entry.lastName}`,
          entry.applicationNumber,
          entry.variableSymbol,
          termLine({ ...entry, name: entry.termName }),
          entry.overdue ? `${statusText} · ${t("paymentsOverview.statuses.OVERDUE")}` : statusText,
          entry.amountDueCzk,
          entry.amountPaidCzk,
          entry.payableCzk,
          spreadsheetDate(entry.paymentDueAt),
          entry.reminderCount,
          entry.lastReminderDeliveredAt ? spreadsheetDate(entry.lastReminderDeliveredAt) : null,
          entry.email,
          entry.phone,
        ]
      }),
    },
  ])
}
