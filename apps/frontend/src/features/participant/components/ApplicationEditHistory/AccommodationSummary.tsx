import { useTranslation } from "react-i18next"

import type { EditableApplication } from "@/features/participant/api/applicationEdit"

export function AccommodationSummary({ saved }: { saved: EditableApplication }) {
  const { t } = useTranslation("participant")
  return (
    <p>
      {saved.individualAccommodation
        ? t("edit.accommodationSummary", {
            request: [t("edit.accommodationIndividual"), saved.accommodationRequest]
              .filter(Boolean)
              .join(" · "),
          })
        : t("edit.noAccommodationRequest")}
    </p>
  )
}
