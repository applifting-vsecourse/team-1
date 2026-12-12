import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { DetailLine } from "@/components/molecules/DetailLine"
import { Button } from "@/components/ui/button"

import type { MyApplication, MyApplicationTerm } from "@/features/participant/api/applications"
import { RoomBeds } from "@/features/participant/components/RoomBeds"
import { RoomWishesLine } from "@/features/participant/components/RoomWishesLine"
import { TermDetailRow } from "@/features/participant/components/TermDetailRow"
import { TermNote } from "@/features/participant/components/TermNote"
import { TermStayLine } from "@/features/participant/components/TermStayLine"

/** What an opened term row shows: the note on its status, the room, the transport, the roommate wishes and the stay. */
// Figma (Design system v2): #633 Moje přihláška · rozbalené řádky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28130-15493 (360 px: 28130-16023)
// Figma (Design system v2): Moje přihláška · Termíny, přání a pozdější odjezd · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-65317 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-65713
export function TermDetails({
  application,
  term,
}: {
  application: MyApplication
  term: MyApplicationTerm
}) {
  const { t } = useTranslation(["participant", "transport"])
  // Transport is chosen from the moment the application is sent, also for a term to evaluate (D-270).
  const hasTransport =
    (term.status === "CONFIRMED" ||
      term.status === "WAITLISTED" ||
      term.status === "TO_EVALUATE") &&
    term.transportOffered
  return (
    <dl className="flex flex-col divide-y divide-border">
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
        <TermDetailRow
          label={t("termDetail.transport")}
          action={
            <Button
              asChild
              size="default"
              variant="outline"
              className="sm:w-55"
            >
              <Link
                to={ROUTES.participant.applicationTransport}
                hash={`transport-${term.termId}`}
                params={{ applicationId: application.id }}
              >
                {t(term.transportDecided ? "termDetail.chosen" : "termDetail.choose")}
              </Link>
            </Button>
          }
        >
          {term.transport ? (
            term.transport.kind === "OWN" ? (
              t("transport:own")
            ) : (
              term.transport.name
            )
          ) : !term.transportDecided ? (
            <span className="text-muted-foreground">{t("termDetail.notSelected")}</span>
          ) : null}
        </TermDetailRow>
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
