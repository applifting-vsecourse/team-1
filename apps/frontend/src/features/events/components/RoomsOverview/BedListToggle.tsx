import { ChevronDown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { ParticipantGenderIcon } from "@/features/events/components/ParticipantGenderIcon"
import type { OverviewBed } from "@/features/events/components/RoomsOverview/lib/room-overview"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"
import { occupiedBeds, participantName } from "@/features/events/lib/room-assignment-labels"

/** Opens the beds of the room on screen; closed it says who sleeps there. */
export function BedListToggle({
  room,
  firstBed,
  isOpen,
  onToggle,
  listIds,
}: {
  room: AssignmentRoom
  firstBed: OverviewBed | undefined
  isOpen: boolean
  onToggle: () => void
  /** Ids of the lists it opens: a long room has one for every piece on paper. */
  listIds: string[]
}) {
  const { t } = useTranslation("events")
  const { genderLabel } = useAssignmentLabels()
  const previewGender =
    !isOpen && firstBed?.kind === "taken" ? firstBed.participant.gender : undefined
  const count = occupiedBeds(room)
  let summary = t("roomOverview.freeBedsSummary", { count: room.beds })
  if (firstBed?.kind === "taken" || firstBed?.kind === "team") {
    const name =
      firstBed.kind === "taken" ? participantName(firstBed.participant) : firstBed.member.name
    summary = count > 1 ? t("roomAssignments.listPreview", { first: name, count: count - 1 }) : name
  }
  return (
    <div className="mx-3 mb-1 flex items-center print:hidden">
      {previewGender && <ParticipantGenderIcon gender={previewGender} />}
      <Button
        variant="ghost"
        size="lg"
        className={cn(
          "h-auto min-h-control min-w-0 flex-1 justify-between py-2",
          previewGender && "has-[>svg]:pl-2",
        )}
        aria-label={t("roomAssignments.listLabel", {
          list: `${t("roomOverview.beds")} · ${room.name}`,
          summary,
        })}
        aria-description={previewGender && genderLabel(previewGender)}
        aria-expanded={isOpen}
        aria-controls={listIds.join(" ")}
        data-beds-open={isOpen}
        onClick={onToggle}
      >
        <span className="min-w-0 flex-1 text-left wrap-anywhere whitespace-normal">{summary}</span>
        <ChevronDown
          aria-hidden
          className={cn("size-4", isOpen && "rotate-180")}
        />
      </Button>
    </div>
  )
}
