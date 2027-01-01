import { useTranslation } from "react-i18next"

import { RowText } from "@/components/molecules/RowText"
import { formatDate, formatDateTime } from "@/lib/date"
import type { DocumentState } from "@/lib/documents"

export function DocumentRowText({ document }: { document: DocumentState }) {
  const { t } = useTranslation("documents")
  const { upload } = document
  const due = document.dueDate
    ? t(document.hasForm ? "organizer.dueLineForm" : "organizer.dueLine", {
        date: formatDate(document.dueDate),
      })
    : t(document.hasForm ? "organizer.noDueLineForm" : "organizer.noDueLine")
  const handed = document.paperSubmittedAt
    ? t(document.paperSubmittedBy ? "organizer.paper" : "organizer.paperNoName", {
        date: formatDate(document.paperSubmittedAt),
        who: document.paperSubmittedBy,
      })
    : upload
      ? t("organizer.uploaded", {
          fileName: upload.fileName,
          date: formatDateTime(upload.uploadedAt),
        })
      : null

  return (
    <RowText
      title={document.name}
      description={handed ?? due}
    />
  )
}
