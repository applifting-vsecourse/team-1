import { AlertTriangle } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

import type { RoomWarning } from "@/features/events/api/room-assignments"
import { RoomWarningMark } from "@/features/events/components/RoomWarningMark"
import { openWarningKinds } from "@/features/events/lib/room-warnings"

export function WarningLabels({ warnings }: { warnings: RoomWarning[] }) {
  const { t } = useTranslation("events")
  const kinds = openWarningKinds(warnings)
  return (
    <>
      {kinds.includes("MIXED_GENDER") ? (
        <Badge
          variant="warning"
          className="gap-1"
        >
          <AlertTriangle
            className="size-3"
            aria-hidden
          />
          {t("roomWarnings.mixedGenderLabel")}
        </Badge>
      ) : null}
      {warnings
        .filter((warning) => warning.acknowledged)
        .map((warning) => (
          <RoomWarningMark
            key={warning.kind}
            warning={warning}
          />
        ))}
    </>
  )
}
