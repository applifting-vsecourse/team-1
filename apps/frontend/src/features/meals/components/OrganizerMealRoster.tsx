import { useQuery } from "@tanstack/react-query"
import { useNavigate, useSearch } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LinkRow } from "@/components/molecules/LinkRow"
import { LoadingState } from "@/components/molecules/LoadingState"
import { RowList } from "@/components/molecules/RowList"
import { ViewToggleGroup, ViewToggleGroupItem } from "@/components/molecules/ViewToggleGroup"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useApplicationListLink } from "@/lib/application-detail-link"

import { mealRosterFilters, mealRosterQueryOptions } from "@/features/meals/api/meals"

// Figma (Design system v2): Stravování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-18489 (360 px: 28045-18833)
export function OrganizerMealRoster({ eventId, termId }: { eventId: string; termId: string }) {
  const { t } = useTranslation("meals")
  const { q: search = "", diet: filter = "all" } = useSearch({ strict: false })
  const { data, isPending, isPlaceholderData, fetchStatus, error, refetch } = useQuery(
    mealRosterQueryOptions(eventId, termId, search.trim(), filter),
  )
  const navigate = useNavigate()
  const detailLink = useApplicationListLink(eventId, "meals", "meals")
  return (
    <Card className="gap-4 p-4 print:hidden">
      <h2 className="text-xl font-semibold">
        {t("kitchen.sectionTitle", { title: t("edit.roster"), count: data?.counts.all ?? 0 })}
      </h2>
      <Input
        type="search"
        className="max-w-96"
        aria-label={t("edit.search")}
        placeholder={t("edit.search")}
        value={search}
        onChange={(e) => {
          const q = e.currentTarget.value
          void navigate({
            to: ".",
            resetScroll: false,
            search: (previous) => ({ ...previous, q: q || undefined }),
            replace: true,
          })
        }}
      />
      <ViewToggleGroup
        isGrid
        aria-label={t("edit.rosterFilter")}
        value={filter}
        onValueChange={(value) => {
          const next = mealRosterFilters.find((key) => key === value)
          if (next) {
            void navigate({
              to: ".",
              resetScroll: false,
              search: (previous) => ({ ...previous, diet: next === "all" ? undefined : next }),
              replace: true,
            })
          }
        }}
      >
        {mealRosterFilters.map((key) => (
          <ViewToggleGroupItem
            key={key}
            value={key}
          >
            {`${t(`edit.${key}`)} · ${data?.counts[key] ?? 0}`}
          </ViewToggleGroupItem>
        ))}
      </ViewToggleGroup>
      {error ? (
        <ErrorState
          title={t("edit.roster")}
          error={error}
          onRetry={() => void refetch()}
        />
      ) : isPending || isPlaceholderData || fetchStatus !== "idle" ? (
        <LoadingState />
      ) : data.rows.length ? (
        <RowList>
          {data.rows.map((person) => (
            <LinkRow
              key={person.applicationId}
              title={`${person.firstName} ${person.lastName}`}
              description={person.restrictions.join(", ") || t(`edit.${person.state}`)}
              link={detailLink(person.applicationId)}
            />
          ))}
        </RowList>
      ) : (
        <p role="status">{t("edit.empty")}</p>
      )}
    </Card>
  )
}
