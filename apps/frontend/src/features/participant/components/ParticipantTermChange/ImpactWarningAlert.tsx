import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

import type { ImpactWarning } from "@/features/participant/components/ParticipantTermChange/lib/change-impact"

export function ImpactWarningAlert({ warning }: { warning: ImpactWarning }) {
  const { t } = useTranslation("participant")
  return (
    <Alert>
      <TriangleAlert aria-hidden />
      <AlertTitle className="line-clamp-none">{t(warning.title)}</AlertTitle>
      {warning.lines.length > 0 ? (
        <AlertDescription>
          <ul className="flex flex-col gap-1">
            {warning.lines.map((line) => (
              <li key={line}>{t(line)}</li>
            ))}
          </ul>
        </AlertDescription>
      ) : null}
    </Alert>
  )
}
