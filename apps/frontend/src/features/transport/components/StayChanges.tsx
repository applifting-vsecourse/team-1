import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import Empty from "@/assets/illustrations/empty.svg?react"
import { DateTile } from "@/components/atoms/DateTile"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDate } from "@/lib/date"

import { stayChangesQueryOptions, type StayChange } from "@/features/transport/api/transport"

// Figma: #661 Příjezdy a odjezdy · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27803-7299 · 360 px 27803-7325
// Empty states · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27803-7945 · 360 px 27803-7971
export function StayChanges({ eventId, termId }: { eventId: string; termId: string }) {
  const { t } = useTranslation("transport")
  const changes = useQuery(stayChangesQueryOptions(eventId, termId))

  if (changes.isPending) return <LoadingState />
  if (changes.isError) {
    return (
      <ErrorState
        title={t("stay.error")}
        error={changes.error}
        onRetry={() => void changes.refetch()}
      />
    )
  }
  if (!changes.data.length) {
    return (
      <EmptyState
        title={t("stay.empty")}
        role="status"
        className="mx-auto w-full max-w-102 gap-4 px-10 py-18 sm:px-6"
        illustration={<Empty className="w-60 max-w-full" />}
      />
    )
  }

  const name = (change: StayChange) => (
    <Link
      to={ROUTES.organizer.application}
      params={{ eventId, applicationId: change.applicationId }}
      className="inline-flex min-h-11 min-w-0 items-center rounded-sm wrap-anywhere text-link underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {change.name}
    </Link>
  )
  const kind = (change: StayChange) => (
    <Badge className="bg-wash">
      {t(change.kind === "ARRIVAL" ? "stay.arrival" : "stay.departure")}
    </Badge>
  )
  const keyOf = (change: StayChange) => `${change.applicationId}:${change.kind}`

  return (
    <section
      aria-label={t("views.stay")}
      className="min-w-0 overflow-hidden rounded-lg border border-border-strong bg-card"
    >
      <div className="hidden lg:block">
        <Table className="table-fixed">
          <TableHeader className="bg-wash [&_th]:text-muted-foreground">
            <TableRow>
              <TableHead className="w-[19%] ps-4">{t("stay.dateAndTime")}</TableHead>
              <TableHead className="w-[25%]">{t("stay.name")}</TableHead>
              <TableHead className="w-[12%]">{t("stay.kind")}</TableHead>
              <TableHead>{t("stay.transportNote")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {changes.data.map((change) => (
              <TableRow key={keyOf(change)}>
                <TableCell className="py-3 ps-4">
                  <div className="flex items-center gap-3">
                    <DateTile date={change.at.slice(0, 10)} />
                    <ChangeTime at={change.at} />
                  </div>
                </TableCell>
                <TableCell className="whitespace-normal">{name(change)}</TableCell>
                <TableCell>{kind(change)}</TableCell>
                <TableCell>—</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="divide-y lg:hidden">
        {changes.data.map((change) => (
          <li
            key={keyOf(change)}
            className="flex min-w-0 items-start gap-3 px-4 py-3"
          >
            <DateTile date={change.at.slice(0, 10)} />
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center justify-between gap-2">
                {name(change)}
                <ChangeTime
                  at={change.at}
                  className="text-base font-semibold"
                />
              </div>
              {kind(change)}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ChangeTime({ at, className = "" }: { at: string; className?: string }) {
  return (
    <time
      dateTime={at}
      className={`shrink-0 tabular-nums ${className}`}
    >
      <span className="sr-only">{formatDate(at.slice(0, 10))} </span>
      {at.slice(11)}
    </time>
  )
}
