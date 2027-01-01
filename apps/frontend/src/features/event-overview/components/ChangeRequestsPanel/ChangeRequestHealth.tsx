import { useTranslation } from "react-i18next"

import type { EventChangeRequest } from "@/features/event-overview/api/changeRequests"

/** The health notes of a request: the current ones and the ones asked for. */
export function ChangeRequestHealth({ detail }: { detail: EventChangeRequest }) {
  const { t } = useTranslation("eventOverview")
  return (
    <>
      <div>
        <p className="text-sm text-muted-foreground">{t("changeRequests.healthCurrent")}</p>
        <p className="break-words whitespace-pre-line">{detail.currentHealthNote}</p>
      </div>
      <div>
        <p className="text-sm text-muted-foreground">{t("changeRequests.healthRequested")}</p>
        <p className="break-words whitespace-pre-line">
          {detail.requestedHealthNote === ""
            ? t("changeRequests.healthRemoved")
            : detail.requestedHealthNote}
        </p>
      </div>
    </>
  )
}
