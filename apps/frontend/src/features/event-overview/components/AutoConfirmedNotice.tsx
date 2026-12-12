import { Info } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { formatDateRange } from "@/lib/date"
import { useEventModules } from "@/lib/event-modules"

import { currentRecords } from "@/features/event-overview/api/substituteRecords"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"

// Says in the detail of an application that the system gave it a freed bed: the current
// confirmation from the waitlist of a term was made by the system, not by an organizer.
export function AutoConfirmedNotice({
  eventId,
  applicationId,
  firstName,
  gender,
  terms,
}: {
  eventId: string
  applicationId: string
  firstName: string
  gender: "FEMALE" | "MALE"
  terms: TermStatusDetail[] | undefined
}) {
  const { t } = useTranslation("eventOverview")
  const { payments: hasPayments } = useEventModules(eventId)
  if (!terms) return null
  const records = currentRecords(terms.flatMap((term) => term.substituteRecords)).filter(
    (record) =>
      record.confirmed.applicationId === applicationId &&
      record.confirmed.status === "CONFIRMED" &&
      record.changedByName === null,
  )
  return records.map((record) => {
    const term = terms.find((row) => row.termId === record.termId)
    if (!term) return null
    return (
      <Alert
        key={record.id}
        className="border-status-info bg-status-info-bg"
      >
        <Info aria-hidden="true" />
        <AlertTitle className="line-clamp-none">{t("autoConfirmed.title")}</AlertTitle>
        <AlertDescription>
          {t(
            `autoConfirmed.body${gender === "FEMALE" ? "Female" : "Male"}${hasPayments ? "" : "NoPayment"}`,
            {
              name: firstName,
              bed: t(`autoConfirmed.bed${record.group}`),
              range: formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true }),
            },
          )}
        </AlertDescription>
      </Alert>
    )
  })
}
