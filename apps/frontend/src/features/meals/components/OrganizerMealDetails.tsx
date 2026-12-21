import { useState } from "react"
import { useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query"
import { useNavigate, useSearch } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { ExpandableRow } from "@/components/molecules/ExpandableRow"
import { LinkRow } from "@/components/molecules/LinkRow"
import { LoadingState } from "@/components/molecules/LoadingState"
import { RowList } from "@/components/molecules/RowList"
import { ViewToggleGroup, ViewToggleGroupItem } from "@/components/molecules/ViewToggleGroup"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useApplicationListLink } from "@/lib/application-detail-link"

import {
  mealKeys,
  mealRosterQueryOptions,
  type OrganizerMeals,
  type OrganizerMealState,
} from "@/features/meals/api/meals"
import { useRevealedMeals } from "@/features/meals/hooks/useRevealedMeals"

import { OrganizerMealEditor } from "./OrganizerMealEditor"

function status(meals: OrganizerMeals) {
  if (meals.noRestrictions) return "none"
  return meals.selectedOptionIds.length || meals.allergies || meals.specialRequest
    ? "restricted"
    : "missing"
}

function restrictions(meals: OrganizerMeals) {
  return meals.options
    .filter((option) => meals.selectedOptionIds.includes(option.id))
    .map((option) => option.name)
    .join(", ")
}

// Figma (Design system v2): Detail přihlášky · Logistika · Stravování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-13715 (360 px: node-id=28045-14278)
/**
 * The application's meals as a row of the Logistika section: the state at the right, the restrictions and the editor
 * when opened. The restrictions are read, and so logged, only when the row is opened.
 */
export function OrganizerMealRow({
  eventId,
  query: { data, isPending, error, refetch },
  isInitiallyOpen = false,
}: {
  eventId: string
  query: UseQueryResult<OrganizerMealState>
  isInitiallyOpen?: boolean
}) {
  const { t } = useTranslation("meals")
  const client = useQueryClient()
  const [isOpen, setIsOpen] = useState(isInitiallyOpen)
  const revealed = useRevealedMeals(eventId, data?.applicationId ?? "", {
    isEnabled: isOpen && data?.state === "restricted",
  })
  if (isPending) return <LoadingState />
  if (error) {
    return (
      <ErrorState
        title={t("own.pageTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  const meals = revealed.data
  const selectedRestrictions = meals ? restrictions(meals) : ""
  const detail =
    data.state === "missing" ? (
      <p>{t("edit.missingHint")}</p>
    ) : data.state === "restricted" ? (
      revealed.error ? (
        <ErrorState
          title={t("own.pageTitle")}
          error={revealed.error}
          onRetry={() => void revealed.refetch()}
        />
      ) : meals ? (
        <div className="flex flex-col gap-3">
          {selectedRestrictions && <p>{selectedRestrictions}</p>}
          {meals.allergies && (
            <p className="break-words whitespace-pre-line">
              <strong>{t("kitchen.allergiesColumn")}</strong> · {meals.allergies}
            </p>
          )}
          {meals.specialRequest && (
            <p className="break-words whitespace-pre-line">
              <strong>{t("own.specialRequestLabel")}</strong> · {meals.specialRequest}
            </p>
          )}
        </div>
      ) : (
        <LoadingState />
      )
    ) : null
  return (
    <ExpandableRow
      title={t("own.pageTitle")}
      isOpen={isOpen}
      onOpenChange={(isNextOpen) => {
        setIsOpen(isNextOpen)
        // Not kept in the browser once hidden; the next opening reads (and logs) them again.
        if (!isNextOpen) {
          client.removeQueries({ queryKey: mealKeys.application(eventId, data.applicationId) })
        }
      }}
      status={
        <Badge variant={data.state === "missing" ? "warning" : "secondary"}>
          {t(`edit.${data.state}`)}
        </Badge>
      }
      action={
        data.editable ? (
          <OrganizerMealEditor
            eventId={eventId}
            meals={data}
            isRevealedByRow={isOpen && data.state === "restricted"}
          />
        ) : undefined
      }
    >
      {detail}
    </ExpandableRow>
  )
}

// Figma (Design system v2): Stravování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-18489 (360 px: 28045-18833)
export function OrganizerMealRoster({ eventId, termId }: { eventId: string; termId: string }) {
  const { t } = useTranslation("meals")
  const { data, isPending, error, refetch } = useQuery(mealRosterQueryOptions(eventId, termId))
  const { q: search = "", diet: filter = "all" } = useSearch({ strict: false })
  const navigate = useNavigate()
  const detailLink = useApplicationListLink(eventId, "meals", "meals")
  const filters = ["all", "missing", "none", "restricted"] as const
  if (isPending) return <LoadingState />
  if (error) {
    return (
      <ErrorState
        title={t("edit.roster")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  const matches = data.filter(
    (person) =>
      (filter === "all" || status(person) === filter) &&
      `${person.firstName} ${person.lastName}`
        .toLocaleLowerCase()
        .includes(search.trim().toLocaleLowerCase()),
  )
  return (
    <Card className="gap-4 p-4 print:hidden">
      <h2 className="text-xl font-semibold">
        {t("kitchen.sectionTitle", { title: t("edit.roster"), count: data.length })}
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
          const next = filters.find((key) => key === value)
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
        {filters.map((key) => (
          <ViewToggleGroupItem
            key={key}
            value={key}
          >
            {`${t(`edit.${key}`)} · ${
              key === "all" ? data.length : data.filter((person) => status(person) === key).length
            }`}
          </ViewToggleGroupItem>
        ))}
      </ViewToggleGroup>
      {matches.length ? (
        <RowList>
          {matches.map((person) => (
            <LinkRow
              key={person.applicationId}
              title={`${person.firstName} ${person.lastName}`}
              description={restrictions(person) || t(`edit.${status(person)}`)}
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
