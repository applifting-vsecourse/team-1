import { LogIn, LogOut } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

import type { NightlyStayChange } from "@/features/events/api/rooms"

export function NightlyStayMarker({
  kind,
  change,
}: {
  kind: NightlyStayChange["kind"]
  change?: NightlyStayChange
}) {
  const { t } = useTranslation("events")
  const Icon = kind === "arrival" ? LogIn : LogOut
  const fullName = change && `${change.firstName} ${change.lastName}`.trim()
  const initial = change && Array.from(change.lastName.trim())[0]
  const shortName = change
    ? [change.firstName, initial && `${initial}.`].filter(Boolean).join(" ")
    : t("nightlyOccupancy.markerName")

  const badge = (
    <Badge
      variant="neutral"
      className="max-w-full rounded-md px-1.5 py-0.5 text-xs leading-4 [&>svg]:size-3.5 [&>svg]:text-foreground"
      tabIndex={change ? 0 : undefined}
    >
      <Icon aria-hidden />
      {fullName ? (
        <span className="sr-only">
          {t(
            kind === "arrival" ? "nightlyOccupancy.arrivalName" : "nightlyOccupancy.departureName",
            {
              name: fullName,
            },
          )}
        </span>
      ) : null}
      <span
        aria-hidden={Boolean(fullName)}
        className="truncate"
      >
        {shortName}
      </span>
    </Badge>
  )
  if (!fullName) return badge
  return (
    <Tooltip>
      <TooltipTrigger asChild>{badge}</TooltipTrigger>
      <TooltipContent>{fullName}</TooltipContent>
    </Tooltip>
  )
}
