import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/atoms/BackLink"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { Card } from "@/components/ui/card"
import type { ApplicationReturnSearch } from "@/lib/application-detail-link"

import { organizerArrangementsQueryOptions } from "@/features/participant/api/organizerArrangements"
import { RoomWishesSection } from "@/features/participant/components/RoomWishesSection/RoomWishesSection"
import { TermStaySection } from "@/features/participant/components/TermStaySection/TermStaySection"

/**
 * The organizer writes roommate wishes and the later arrival / earlier departure for a participant
 * who does not use the application (D-191). The cards are the participant's own, only the data
 * and the API they write to are the organizer's.
 */
// Figma (Design system v2): #787–788 / Organizátor · Přání spolubydlení a pobyt · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27488-124611 (360 px: node-id=27488-124746)
// Figma (Design system v2): #790 / Organizátor · Přání a pobyt po skončení termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27488-124815
export function OrganizerArrangements({
  eventId,
  applicationId,
  ...returnSearch
}: ApplicationReturnSearch & {
  eventId: string
  applicationId: string
}) {
  const { t } = useTranslation("participant")
  const { data, isPending, error, refetch } = useQuery(
    organizerArrangementsQueryOptions(applicationId),
  )
  const [editingTermId, setEditingTermId] = useState<string | null>(null)

  if (isPending) return <LoadingState />
  if (error) {
    return (
      <ErrorState
        title={t("organizerArrangements.errorTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }

  const withWishes = data.terms.filter((term) => term.roomWishes !== undefined)
  const withStay = data.terms.filter((term) => term.stay !== undefined)
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <BackLink
          to={ROUTES.organizer.application}
          params={{ eventId, applicationId }}
          search={returnSearch}
        >
          {t("organizerArrangements.back")}
        </BackLink>
        <div className="min-w-0 flex-1 wrap-anywhere">
          <SectionHeader
            title={t("organizerArrangements.title")}
            description={`${data.firstName} ${data.lastName}`}
          />
        </div>
      </div>
      {withWishes.length === 0 && withStay.length === 0 ? (
        <Card className="p-4">
          <p>{t("organizerArrangements.nothing")}</p>
        </Card>
      ) : null}
      <RoomWishesSection
        applicationId={applicationId}
        writer="organizer"
        terms={withWishes.map((term) => ({
          ...term,
          termEditable: term.editable,
          roomWishes: term.roomWishes?.names,
          noRoomWishes: term.roomWishes?.noRoomWishes,
          canDecline: term.roomWishes?.canDecline,
        }))}
        editingTermId={editingTermId}
        onStartEditing={setEditingTermId}
        onStopEditing={(termId) =>
          setEditingTermId((current) => (current === termId ? null : current))
        }
      />
      <TermStaySection
        applicationId={applicationId}
        writer="organizer"
        terms={withStay.map((term) => ({ ...term, termEditable: term.editable }))}
      />
    </div>
  )
}
