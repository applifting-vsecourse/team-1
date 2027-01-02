import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import type { DocumentState } from "@/lib/documents"

export function DocumentProgressBadge({ document }: { document: DocumentState }) {
  const { t } = useTranslation("documents")
  if (document.progress === "HANDED_IN") {
    const isAccepted = document.upload?.status === "ACCEPTED" && !document.paperSubmittedAt
    return (
      <Badge variant="success">{t(isAccepted ? "organizer.accepted" : "organizer.handedIn")}</Badge>
    )
  }
  if (document.progress === "PENDING_REVIEW") {
    return <Badge variant="info">{t("organizer.pending")}</Badge>
  }
  if (document.progress === "RETURNED") {
    return <Badge variant="warning">{t("organizer.returned")}</Badge>
  }
  return (
    <Badge variant="neutral">
      {t(document.acceptsUpload ? "organizer.notUploaded" : "organizer.notHandedIn")}
    </Badge>
  )
}
