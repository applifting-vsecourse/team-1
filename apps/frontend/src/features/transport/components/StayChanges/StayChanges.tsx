import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import Empty from "@/assets/illustrations/empty.svg?react"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { stayChangesQueryOptions, type StayChange } from "@/features/transport/api/transport"
import { StayChangeTime } from "@/features/transport/components/StayChanges/StayChangeTime"

type ParticipantStay = Pick<StayChange, "name" | "applicationId"> &
  Partial<Record<StayChange["kind"], string>>

function groupByParticipant(changes: StayChange[]) {
  const participants = new Map<string, ParticipantStay>()
  for (const { applicationId, name, kind, at } of changes) {
    const participant = participants.get(applicationId) ?? { applicationId, name }
    participant[kind] = at
    participants.set(applicationId, participant)
  }
  return [...participants.values()]
}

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

  return (
    <section
      aria-label={t("views.stay")}
      className="min-w-0 overflow-hidden rounded-lg border border-border-strong bg-card"
    >
      <Table className="table-fixed">
        <TableHeader>
          <TableRow>
            <TableHead
              scope="col"
              className="ps-4"
            >
              {t("stay.name")}
            </TableHead>
            <TableHead
              scope="col"
              className="whitespace-normal"
            >
              {t("stay.arrival")}
            </TableHead>
            <TableHead
              scope="col"
              className="pe-4 whitespace-normal"
            >
              {t("stay.departure")}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {groupByParticipant(changes.data).map(({ applicationId, name, ARRIVAL, DEPARTURE }) => (
            <TableRow key={applicationId}>
              <TableCell className="py-2 ps-4 whitespace-normal">
                <Link
                  to={ROUTES.organizer.application}
                  params={{ eventId, applicationId }}
                  className="inline-flex min-h-control items-center rounded-sm wrap-anywhere text-link underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {name}
                </Link>
              </TableCell>
              <TableCell className="py-2 whitespace-normal">
                {ARRIVAL ? <StayChangeTime at={ARRIVAL} /> : "—"}
              </TableCell>
              <TableCell className="py-2 pe-4 whitespace-normal">
                {DEPARTURE ? <StayChangeTime at={DEPARTURE} /> : "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  )
}
