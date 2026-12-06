import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { DetailLine } from "@/components/molecules/DetailLine"

import type { MyApplication, MyApplicationTerm } from "@/features/participant/api/applications"
import { RoomBeds } from "@/features/participant/components/RoomBeds"
import { RoomWishesLine } from "@/features/participant/components/RoomWishesLine"
import { TermNote } from "@/features/participant/components/TermNote"
import { TermStayLine } from "@/features/participant/components/TermStayLine"

const linkClass =
  "flex min-h-control items-center font-medium text-link underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

/** What an opened term row shows: the note on its status, the room, the transport, the roommate wishes and the stay. */
// Figma (Design system v2): #633 Moje přihláška · rozbalené řádky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28130-15493 (360 px: 28130-16023)
export function TermDetails({
  application,
  term,
}: {
  application: MyApplication
  term: MyApplicationTerm
}) {
  const { t } = useTranslation("participant")
  // Transport is chosen from the moment the application is sent, also for a term to evaluate (D-270).
  const hasTransport =
    (term.status === "CONFIRMED" ||
      term.status === "WAITLISTED" ||
      term.status === "TO_EVALUATE") &&
    term.transportOffered
  return (
    <dl className="flex flex-col">
      <TermNote
        application={application}
        term={term}
      />
      {term.room ? (
        <DetailLine label={t("termDetail.room")}>
          {term.room.name ?? t("detail.roomNotAssigned")}
          {term.room.name && term.room.occupancy ? (
            <span className="mt-2 flex flex-col gap-2">
              <span className="text-muted-foreground tabular-nums">
                {t("detail.roomOccupancy", {
                  occupied: term.room.occupancy.occupants.length,
                  beds: term.room.occupancy.beds,
                })}
              </span>
              <RoomBeds occupancy={term.room.occupancy} />
            </span>
          ) : null}
        </DetailLine>
      ) : null}
      {hasTransport ? (
        <DetailLine label={t("termDetail.transport")}>
          <Link
            to={ROUTES.participant.applicationTransport}
            hash={`transport-${term.termId}`}
            params={{ applicationId: application.id }}
            className={linkClass}
          >
            {t(term.transportDecided ? "termDetail.chosen" : "termDetail.choose")}
          </Link>
        </DetailLine>
      ) : null}
      {term.roomWishes !== undefined ? (
        <RoomWishesLine
          applicationId={application.id}
          term={{ ...term, canDecline: term.noRoomWishes !== true && term.room === undefined }}
        />
      ) : null}
      {term.stay !== undefined ? (
        <TermStayLine
          applicationId={application.id}
          term={term}
        />
      ) : null}
    </dl>
  )
}
