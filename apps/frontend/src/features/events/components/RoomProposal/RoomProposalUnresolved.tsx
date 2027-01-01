import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"

import type { RoomAssignments } from "@/features/events/api/room-assignments"
import { peopleById, unfulfilledWishes, type RoomDraft } from "@/features/events/lib/room-proposal"

import { RoomProposalIndividualBadge } from "./RoomProposalIndividualBadge"

/** Who stays without a bed, with the reason, and the wishes that do not come true. */
export function RoomProposalUnresolved({
  data,
  draft,
  nameOf,
  isCompact,
}: {
  data: RoomAssignments
  draft: RoomDraft
  nameOf: (applicationTermId: string) => string
  isCompact: boolean
}) {
  const { t } = useTranslation("events")
  const failedWishes = unfulfilledWishes(data.rooms, draft)
  if (draft.unplaced.length === 0 && failedWishes.length === 0) return null
  // An individual room has no gender either, but it never makes the rooms shared.
  const hasSharedRooms = data.rooms.some((room) => room.gender === null && !room.individual)
  const people = peopleById(data)
  return (
    <Card className="gap-4 py-4">
      {draft.unplaced.length > 0 ? (
        <section className="flex flex-col gap-2 px-6">
          <h4 className="text-sm font-semibold">
            {t("roomProposal.noBedTitle", { count: draft.unplaced.length })}
          </h4>
          <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
            {draft.unplaced.map((item) => {
              const person = people.get(item.applicationTermId)
              const name = nameOf(item.applicationTermId)
              if (item.reason === "INDIVIDUAL_ACCOMMODATION") {
                return (
                  <li key={item.applicationTermId}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span>{name}</span>
                      <RoomProposalIndividualBadge
                        name={name}
                        note={person?.accommodationRequest ?? null}
                        isCompact={isCompact}
                      />
                    </div>
                    <p>{t("roomProposal.individual")}</p>
                  </li>
                )
              }

              const reason = hasSharedRooms
                ? t("roomProposal.noBedAny")
                : t(
                    person?.gender === "MALE"
                      ? "roomProposal.noBedMale"
                      : "roomProposal.noBedFemale",
                  )
              return (
                <li key={item.applicationTermId}>
                  {name} · {reason}
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}
      {failedWishes.length > 0 ? (
        <section
          className={`flex flex-col gap-2 px-6 ${draft.unplaced.length > 0 ? "border-t border-border pt-4" : ""}`}
        >
          <h4 className="text-sm font-semibold">
            {t("roomProposal.wishesTitle", { count: failedWishes.length })}
          </h4>
          <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
            {failedWishes.map((wish) => (
              <li key={`${wish.applicationTermId}:${wish.name}`}>
                {t("roomProposal.wishLine", {
                  name: nameOf(wish.applicationTermId),
                  wish: wish.name,
                })}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </Card>
  )
}
