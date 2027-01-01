import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"

import type { EditableApplication } from "@/features/participant/api/applicationEdit"
import { AccommodationSummary } from "@/features/participant/components/ApplicationEditHistory/AccommodationSummary"
import { EditHistoryLine } from "@/features/participant/components/ApplicationEditHistory/EditHistoryLine"

// Figma: US-34 / Uloženo · detail přihlášky a historie · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK?node-id=20491-17822
export function ApplicationEditHistory({ saved }: { saved: EditableApplication }) {
  const { t } = useTranslation("participant")
  return (
    <div className="flex w-full max-w-225 flex-col gap-6">
      <Card className="gap-4 p-4">
        <h2 className="text-2xl font-semibold">{t("edit.accommodationSummaryTitle")}</h2>
        <AccommodationSummary saved={saved} />
      </Card>
      <Card className="gap-4 p-4">
        <h2 className="text-2xl font-semibold">{t("edit.historyHeading")}</h2>
        <ul className="flex flex-col gap-4">
          {saved.history.map((change) => (
            <EditHistoryLine
              key={change.id}
              change={change}
            />
          ))}
        </ul>
      </Card>
    </div>
  )
}
