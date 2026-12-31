import type { ComponentProps } from "react"
import { LogIn, LogOut } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

import type { NightlyStayChange } from "@/features/events/api/rooms"

export function NightlyStayBadge({
  kind,
  change,
  fullName,
  ...props
}: ComponentProps<"span"> & {
  kind: NightlyStayChange["kind"]
  change?: NightlyStayChange
  fullName?: string
}) {
  const { t } = useTranslation("events")
  const Icon = kind === "arrival" ? LogIn : LogOut
  const initial = change && Array.from(change.lastName.trim())[0]
  const shortName = change
    ? [change.firstName, initial && `${initial}.`].filter(Boolean).join(" ")
    : t("nightlyOccupancy.markerName")

  return (
    <Badge
      variant="neutral"
      className="max-w-full rounded-md px-1.5 py-0.5 text-xs leading-4 [&>svg]:size-3.5 [&>svg]:text-foreground"
      tabIndex={change ? 0 : undefined}
      {...props}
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
        className="min-w-0 wrap-anywhere whitespace-normal md:truncate print:overflow-visible print:whitespace-normal"
      >
        {fullName ? (
          <>
            <span className="md:hidden print:hidden">{fullName}</span>
            <span className="hidden md:inline print:inline">{shortName}</span>
          </>
        ) : (
          shortName
        )}
      </span>
    </Badge>
  )
}
