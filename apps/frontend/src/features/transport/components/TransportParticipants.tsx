import { useQuery } from "@tanstack/react-query"
import { useNavigate, useSearch } from "@tanstack/react-router"
import { Search } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/atoms/BackLink"
import { Seo } from "@/components/atoms/Seo"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { Input } from "@/components/ui/input"
import { termLine, termTitle } from "@/lib/term-label"

import { transportParticipantsQueryOptions } from "@/features/transport/api/transport"

import { TransportParticipantTable } from "./TransportParticipantTable"

// Participants of one way of transport.
// Figma (Design system v2): Účastníci spoje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-19008 (360 px: 28045-19362)
export function TransportParticipants({
  eventId,
  transportId,
}: {
  eventId: string
  transportId: string
}) {
  const { t } = useTranslation("transport")
  const query = useQuery(transportParticipantsQueryOptions(eventId, transportId))
  const { q: search = "", page = 1 } = useSearch({ strict: false })
  const navigate = useNavigate()
  const setSearch = (q: string) => {
    void navigate({
      to: ".",
      resetScroll: false,
      search: (previous) => ({ ...previous, q: q || undefined, page: undefined }),
      replace: true,
    })
  }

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
  const { participants, ...term } = query.data
  const name = query.data.kind === "OWN" ? t("own") : query.data.name
  const title = t("participantsTitle", { name })
  const termValue = { ...term, name: term.termName }
  const words = normalize(search).split(/\s+/).filter(Boolean)
  const shown = participants.filter((participant) =>
    words.every((word) => normalize(participant.name).includes(word)),
  )

  return (
    <div className="flex flex-col gap-6">
      <Seo title={title} />
      <div className="flex flex-col gap-3">
        <BackLink
          to={ROUTES.organizer.eventTransport}
          params={{ eventId }}
        >
          {t("back")}
        </BackLink>
        <div className="min-w-0 flex-1 wrap-anywhere">
          <SectionHeader
            title={title}
            description={termLine(termValue)}
          />
        </div>
      </div>
      {participants.length === 0 ? (
        <EmptyState message={t("noParticipants")} />
      ) : (
        <>
          <div className="relative md:max-w-84">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              aria-label={t("searchParticipant")}
              placeholder={t("searchParticipant")}
              className="pl-control"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <TransportParticipantTable
            key={transportId}
            eventId={eventId}
            transportId={transportId}
            transportName={name}
            participants={shown}
            summary={t("termParticipants", { term: termTitle(termValue), count: shown.length })}
            page={page - 1}
            onPageChange={(index) => {
              void navigate({
                to: ".",
                resetScroll: false,
                search: (previous) => ({ ...previous, page: index > 0 ? index + 1 : undefined }),
              })
            }}
          />
        </>
      )}
    </div>
  )
}

function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim()
}
