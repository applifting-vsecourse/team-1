import { Link } from "@tanstack/react-router"
import { ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Checkbox } from "@/components/ui/checkbox"
import { TableCell, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"

import {
  type TermTransportParticipant,
  type TransportSummary,
} from "@/features/transport/api/transport"
import { departureText } from "@/features/transport/lib/departure"

import { TransportChoice } from "./TransportChoice"

export function TermTransportRosterRow({
  eventId,
  participant,
  options,
  isSelectable,
  isSelected,
  isHighlighted,
  isPending,
  onSelect,
  onChange,
}: {
  eventId: string
  participant: TermTransportParticipant
  options: TransportSummary[]
  isSelectable: boolean
  isSelected: boolean
  isHighlighted: boolean
  isPending: boolean
  onSelect: (isChecked: boolean) => void
  onChange: (transportId: string) => void
}) {
  const { t } = useTranslation("transport")
  const { applicationId, name, transportId, isEditable } = participant
  const option = options.find((item) => item.id === transportId)
  const departure = option?.departureAt
    ? [departureText(option.departureAt, t("at")), option.departurePlace]
        .filter(Boolean)
        .join(" · ")
    : null

  return (
    <TableRow
      role="row"
      data-state={isSelected || isHighlighted ? "selected" : undefined}
      className="max-lg:grid max-lg:grid-cols-[minmax(0,1fr)_auto] max-lg:items-center max-lg:gap-2 max-lg:p-4"
    >
      <TableCell
        role="cell"
        className="py-2 ps-4 max-lg:p-0"
      >
        <div className="flex items-center gap-3">
          {isSelectable && isEditable ? (
            <Checkbox
              aria-label={t("termRoster.select", { name })}
              checked={isSelected}
              disabled={isPending}
              onCheckedChange={(isChecked) => onSelect(isChecked === true)}
            />
          ) : null}
          <span className="font-semibold wrap-anywhere whitespace-normal">{name}</span>
        </div>
      </TableCell>
      <TableCell
        role="cell"
        className="max-lg:col-span-2 max-lg:row-start-2 max-lg:p-0"
      >
        {isEditable && options.length > 0 ? (
          <TransportChoice
            label={t("termRoster.transportOf", { name })}
            value={transportId ?? ""}
            options={options}
            isDisabled={isPending}
            placeholder={t("termRoster.notChosen")}
            onChange={onChange}
          />
        ) : (
          <span
            className={cn("wrap-anywhere whitespace-normal", !option && "text-muted-foreground")}
          >
            {option?.kind === "OWN" ? t("own") : (option?.name ?? t("termRoster.notChosen"))}
          </span>
        )}
      </TableCell>
      <TableCell
        role="cell"
        className={cn(
          "wrap-anywhere whitespace-normal text-muted-foreground max-lg:col-span-2 max-lg:row-start-3 max-lg:p-0",
          !departure && "max-lg:hidden",
        )}
      >
        {departure ?? "–"}
      </TableCell>
      <TableCell
        role="cell"
        className="w-12 max-lg:col-start-2 max-lg:row-start-1 max-lg:w-auto max-lg:p-0"
      >
        <Link
          to={ROUTES.organizer.application}
          params={{ eventId, applicationId }}
          aria-label={t("termRoster.openApplication", { name })}
          className="inline-flex size-8 items-center justify-center rounded-control text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
        >
          <ChevronRight
            className="size-4"
            aria-hidden
          />
        </Link>
      </TableCell>
    </TableRow>
  )
}
