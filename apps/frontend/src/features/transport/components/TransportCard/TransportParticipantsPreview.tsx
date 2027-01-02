import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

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
import { useApplicationListLink } from "@/lib/application-detail-link"

import { transportParticipantsQueryOptions } from "@/features/transport/api/transport"

// Figma (Design system v2): Karta spoje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28422-60113 (360 px: 28422-60534)
export function TransportParticipantsPreview({
  eventId,
  transportId,
}: {
  eventId: string
  transportId: string
}) {
  const { t } = useTranslation("transport")
  const detailLink = useApplicationListLink(eventId, "transport")
  const query = useQuery(transportParticipantsQueryOptions(eventId, transportId))

  if (!query.data) {
    return query.isError ? (
      <ErrorState
        title={t("loadFailed")}
        error={query.error}
        onRetry={() => {
          void query.refetch()
        }}
      />
    ) : (
      <LoadingState />
    )
  }
  const { participants } = query.data
  if (participants.length === 0) {
    return <p className="py-2 text-muted-foreground">{t("noParticipants")}</p>
  }

  const middle = Math.ceil(participants.length / 2)
  return (
    <div className="grid gap-x-12 max-lg:divide-y max-lg:divide-border lg:grid-cols-2">
      {[participants.slice(0, middle), participants.slice(middle)].map(
        (group, index) =>
          group.length > 0 && (
            <Table
              key={index}
              className="w-full table-fixed text-left max-lg:text-sm"
            >
              <colgroup>
                <col className="w-3/5" />
                <col />
              </colgroup>
              <TableHeader className={index === 1 ? "max-lg:sr-only" : undefined}>
                <TableRow>
                  <TableHead className="pl-0">{t("termRoster.participant")}</TableHead>
                  <TableHead className="px-0">{t("phone")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {group.map(({ applicationId, name, phone }) => (
                  <TableRow
                    key={applicationId}
                    className="h-12"
                  >
                    <TableCell className="py-0 pr-1 pl-0 wrap-anywhere whitespace-normal">
                      <Link
                        {...detailLink(applicationId)}
                        className="inline-block rounded-sm py-2 text-link underline focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        {name}
                      </Link>
                    </TableCell>
                    <TableCell className="px-0 text-sm wrap-anywhere whitespace-normal text-muted-foreground">
                      {phone ?? "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ),
      )}
    </div>
  )
}
