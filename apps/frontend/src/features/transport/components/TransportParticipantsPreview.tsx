import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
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
    <div className="grid gap-x-12 lg:grid-cols-2">
      {[participants.slice(0, middle), participants.slice(middle)].map(
        (group, index) =>
          group.length > 0 && (
            <table
              key={index}
              className="w-full table-fixed text-left max-lg:text-sm"
            >
              <thead className={index === 1 ? "max-lg:sr-only" : undefined}>
                <tr className="border-b text-sm text-muted-foreground">
                  <th className="w-3/5 py-2 font-normal">{t("termRoster.participant")}</th>
                  <th className="py-2 font-normal">{t("phone")}</th>
                </tr>
              </thead>
              <tbody>
                {group.map(({ applicationId, name, phone }) => (
                  <tr
                    key={applicationId}
                    className="h-12 border-b"
                  >
                    <td className="pr-1 wrap-anywhere">
                      <Link
                        {...detailLink(applicationId)}
                        className="inline-block rounded-sm py-2 text-link underline focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        {name}
                      </Link>
                    </td>
                    <td className="text-sm wrap-anywhere text-muted-foreground">{phone ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ),
      )}
    </div>
  )
}
