import { Link } from "@tanstack/react-router"
import { ChevronDown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

import type { IndividualRequest } from "@/features/events/api/individual-requests"
import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { IndividualRequestRoom } from "@/features/events/components/IndividualRequestRoom"
import { participantName } from "@/features/events/components/room-assignment-labels"

export function IndividualRequestRow({
  item,
  eventId,
  room,
  onShowParticipant,
}: {
  item: IndividualRequest
  eventId: string
  room: AssignmentRoom | undefined
  onShowParticipant: (id: string) => void
}) {
  const { t } = useTranslation("events")
  const name = participantName(item)
  return (
    <Collapsible asChild>
      <div
        role="row"
        className="grid items-start gap-2 border-b px-4 py-3 last:border-b-0 lg:col-span-3 lg:grid-cols-subgrid lg:items-center lg:gap-4"
      >
        <div
          role="cell"
          className="min-w-0 wrap-anywhere"
        >
          {item.request ? (
            <>
              <CollapsibleTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="group -mx-2 h-auto min-h-8 max-w-full justify-start px-2 text-left whitespace-normal"
                >
                  <span className="min-w-0 wrap-anywhere">{name}</span>
                  <ChevronDown
                    aria-hidden
                    className="group-data-[state=open]:rotate-180"
                  />
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent
                forceMount
                className="text-sm whitespace-pre-wrap data-[state=closed]:line-clamp-2"
              >
                {item.request}
              </CollapsibleContent>
            </>
          ) : (
            <p className="text-sm font-medium">{name}</p>
          )}
        </div>
        <div role="cell">
          {item.status === "WAITLISTED" ? (
            <Badge variant="waitlist">{t("individualRequests.waitlisted")}</Badge>
          ) : item.status === "TO_EVALUATE" && !room ? (
            <Badge variant="secondary">{t("roomAssignments.statusToEvaluate")}</Badge>
          ) : room ? (
            <IndividualRequestRoom
              room={room}
              participantId={item.applicationTermId}
            />
          ) : (
            <Badge variant="secondary">{t("individualRequests.noRoom")}</Badge>
          )}
        </div>
        <div
          role="cell"
          className="flex flex-wrap items-center gap-2 lg:justify-end"
        >
          <Button
            asChild
            size="sm"
            variant="ghost"
            className="-ml-2 min-h-control px-2 lg:min-h-8"
          >
            <Link
              to={ROUTES.organizer.application}
              params={{ eventId, applicationId: item.applicationId }}
              aria-label={t("individualRequests.openApplication", { name })}
            >
              {t("individualRequests.openApplicationShort")}
            </Link>
          </Button>
          {item.status === "CONFIRMED" || (item.status === "TO_EVALUATE" && room) ? (
            <Button
              size="sm"
              variant="outline"
              className="min-h-control lg:min-h-8"
              aria-label={t("individualRequests.showParticipantInRooms", { name })}
              onClick={() => onShowParticipant(item.applicationTermId)}
            >
              {t("individualRequests.showInRooms")}
            </Button>
          ) : null}
        </div>
      </div>
    </Collapsible>
  )
}
