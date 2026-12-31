import { ListChecks, Lock, TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { SettingsCard } from "@/components/molecules/SettingsCard"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"

import type { EvaluationMode } from "@/features/events/api/events"

import { LockedChoices } from "./LockedChoices"

export function LockedMode({ mode }: { mode: EvaluationMode }) {
  const { t } = useTranslation("events")
  return (
    <SettingsCard
      icon={ListChecks}
      title={t("evaluationMode.title")}
      description={t("evaluationMode.description")}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge>{t(`evaluationMode.${mode === "AUTOMATIC" ? "automatic" : "manual"}`)}</Badge>
        <Badge variant="secondary">
          <Lock aria-hidden="true" />
          {t("evaluationMode.locked")}
        </Badge>
      </div>
      <LockedChoices selected={mode} />
      <Alert
        role="note"
        className="mt-auto"
      >
        <TriangleAlert aria-hidden />
        <AlertDescription>{t("evaluationMode.lockedReason")}</AlertDescription>
      </Alert>
    </SettingsCard>
  )
}
