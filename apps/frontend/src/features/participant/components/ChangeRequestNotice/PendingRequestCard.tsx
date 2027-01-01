import { useTranslation } from "react-i18next"

import { DetailItem } from "@/components/molecules/DetailItem"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { termDatesLine } from "@/lib/term-label"

import type { MyApplicationTerm } from "@/features/participant/api/applications"
import type { ChangeRequest } from "@/features/participant/api/changeRequests"
import {
  describeRequest,
  termLabels,
} from "@/features/participant/components/ChangeRequestNotice/lib/change-request"
import { termStatusDisplay } from "@/features/participant/lib/format"

/** A request still waiting for the organizer, with what holds in the meantime. */
export function PendingRequestCard({
  request,
  terms,
}: {
  request: ChangeRequest
  terms: Pick<MyApplicationTerm, "termId" | "status">[]
}) {
  const { t } = useTranslation("participant")
  const { removedIds, addedIds, isCancel } = describeRequest(request)
  const currentIds = removedIds.length > 0 ? removedIds : request.currentTermIds
  const currentAttendance = request.terms
    .filter((term) => currentIds.includes(term.id))
    .map((term) => {
      const attendance = terms.find((item) => item.termId === term.id)
      const label = termDatesLine(term)
      return attendance
        ? `${label} · ${t(`status.${termStatusDisplay[attendance.status].label}`)}`
        : label
    })
  const hasConfirmedAttendance =
    currentIds.length > 0 &&
    currentIds.every((id) =>
      terms.some((term) => term.termId === id && term.status === "CONFIRMED"),
    )
  return (
    <Card
      className="gap-4 p-4 sm:p-6"
      aria-live="polite"
    >
      <h2 className="text-2xl font-bold tracking-tight">
        {t(isCancel ? "request.pendingCancelTitle" : "request.pendingChangeTitle")}
      </h2>
      <Badge
        variant="warning"
        className="border-0"
      >
        {t("request.status.PENDING")}
      </Badge>
      {!isCancel && (
        <DetailItem label={t("request.requestedTerm")}>
          {termLabels(request, addedIds, termDatesLine)}
        </DetailItem>
      )}
      {currentAttendance.length > 0 && (
        <DetailItem label={t("request.currentAttendance")}>
          {currentAttendance.join(", ")}
        </DetailItem>
      )}
      {hasConfirmedAttendance && <p>{t("request.pendingAttendance")}</p>}
    </Card>
  )
}
