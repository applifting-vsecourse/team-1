import { useState } from "react"
import { useQueryClient, type UseQueryResult } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { ExpandableRow } from "@/components/molecules/ExpandableRow"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Badge } from "@/components/ui/badge"

import { mealKeys, type OrganizerMealState } from "@/features/meals/api/meals"
import { OrganizerMealEditor } from "@/features/meals/components/OrganizerMealEditor"
import { OrganizerMealRowContent } from "@/features/meals/components/OrganizerMealRow/OrganizerMealRowContent"
import { useRevealedMeals } from "@/features/meals/hooks/useRevealedMeals"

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
  return (
    <ExpandableRow
      title={t("own.pageTitle")}
      isOpen={isOpen}
      onOpenChange={(isNextOpen) => {
        setIsOpen(isNextOpen)
        // Not kept in the browser once hidden; the next opening reads (and logs) them again.
        if (!isNextOpen) {
          client.removeQueries({
            queryKey: mealKeys.application(eventId, data.applicationId),
            exact: true,
          })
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
          />
        ) : undefined
      }
    >
      {data.state !== "none" && (
        <OrganizerMealRowContent
          state={data.state}
          query={revealed}
        />
      )}
    </ExpandableRow>
  )
}
