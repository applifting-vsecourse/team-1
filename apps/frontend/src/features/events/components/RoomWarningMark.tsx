import { ShieldCheck } from "lucide-react"
import { useTranslation } from "react-i18next"

import { HelpTooltipContent } from "@/components/atoms/HelpTooltipContent"
import { Tooltip, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { formatDate } from "@/lib/date"

import type { RoomWarning } from "@/features/events/api/room-assignments"

/**
 * A confirmed warning is settled: in the header of the room it is only an icon (the size of the
 * other icons there); the note and who confirmed it are in its tooltip.
 */
export function RoomWarningMark({ warning }: { warning: RoomWarning }) {
  const { t } = useTranslation("events")
  const label = t(
    warning.kind === "MIXED_GENDER"
      ? "roomWarnings.mixedGenderAcknowledged"
      : "roomWarnings.overcrowdedAcknowledged",
  )
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="rounded-sm p-1 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring print:hidden"
            aria-label={label}
          >
            <ShieldCheck
              className="size-4"
              aria-hidden
            />
          </button>
        </TooltipTrigger>
        <HelpTooltipContent isLong>
          <p className="font-medium">{label}</p>
          {warning.note ? (
            <p className="break-words">{t("roomWarnings.note", { note: warning.note })}</p>
          ) : null}
          <p className="text-xs">
            {t("roomWarnings.confirmedBy", {
              name: warning.acknowledgedBy ?? "",
              date: warning.acknowledgedAt ? formatDate(warning.acknowledgedAt) : "",
            })}
          </p>
        </HelpTooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
