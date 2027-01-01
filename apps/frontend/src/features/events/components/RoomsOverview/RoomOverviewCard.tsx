import { useId } from "react"

import { cn } from "@/lib/utils"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { RoomRequirementsWarning } from "@/features/events/components/RoomRequirementsWarning"
import { chunkBeds } from "@/features/events/components/RoomsOverview/lib/print-chunks"
import { overviewBeds } from "@/features/events/components/RoomsOverview/lib/room-overview"
import { RoomWarningStrip } from "@/features/events/components/RoomWarningStrip/RoomWarningStrip"
import { hasRoomRequirementsWarning } from "@/features/events/lib/room-warnings"

import { BedListToggle } from "./BedListToggle"
import { BedRow } from "./BedRow"
import { RoomContinuedHeader } from "./RoomContinuedHeader"
import { RoomOverviewHeader } from "./RoomOverviewHeader"
import { RoomShell } from "./RoomShell"
import type { RoomControls } from "./types"

/** A room like in the room assignment: name and gender, occupancy with a bar, extra beds, people. */
export function RoomOverviewCard({
  room,
  controls,
  isCompact,
}: {
  room: AssignmentRoom
  controls?: RoomControls
  isCompact?: boolean
}) {
  const beds = overviewBeds(room)
  const chunks = chunkBeds(beds)
  const bedsId = useId()
  const isBedListOpen = controls?.isBedListOpen ?? false
  const selection = controls?.selection
  return (
    <RoomShell
      roomId={room.id}
      controls={controls}
      className={cn(
        "flex flex-col overflow-hidden bg-card print:block print:h-auto print:overflow-visible print:rounded-none print:border-0",
        !isCompact && "rounded-xl border border-border",
        selection &&
          (selection.isSelected || selection.isSkipped) &&
          "bg-accent print:bg-transparent",
      )}
    >
      {chunks.map((chunk, chunkIndex) => (
        // On screen the pieces are invisible wrappers (`contents`); on paper each is a bordered
        // block that stays on one page, so a header is never left alone at the bottom of a page.
        <div
          key={chunkIndex}
          className={cn(
            "contents print:block print:break-inside-avoid print:border print:border-black",
            chunkIndex > 0 && "print:-mt-px",
          )}
        >
          {chunkIndex === 0 ? (
            <RoomOverviewHeader
              room={room}
              controls={controls}
              isCompact={isCompact}
            />
          ) : (
            <RoomContinuedHeader room={room} />
          )}
          {chunkIndex === 0 && controls ? (
            <BedListToggle
              room={room}
              firstBed={beds[0]}
              isOpen={isBedListOpen}
              onToggle={controls.onToggleBedList}
              listIds={chunks.map((_, index) => `${bedsId}-${index}`)}
            />
          ) : null}
          {chunkIndex === 0 && controls
            ? controls.warnings.map((warning) => (
                <div
                  key={`${warning.kind}-${warning.roomId}`}
                  className="print:hidden"
                >
                  <RoomWarningStrip
                    room={room}
                    warning={warning}
                    onAcknowledge={controls.canEdit ? controls.onAcknowledge : undefined}
                  />
                </div>
              ))
            : null}
          <ul
            id={`${bedsId}-${chunkIndex}`}
            className={cn(
              "flex-1 border-border print:border-t print:border-black",
              controls && !isBedListOpen && "hidden print:block",
              chunkIndex === 0 && "border-t",
              // Between the pieces of a room the rows keep their line on screen, but not on paper.
              chunkIndex < chunks.length - 1 && "[&>li:last-child]:border-b",
              "print:[&>li:last-child]:border-b-0",
            )}
          >
            {chunk.map((bed, index) => (
              <BedRow
                key={
                  bed.kind === "taken"
                    ? bed.participant.applicationTermId
                    : bed.kind === "team"
                      ? bed.member.teamMemberTermId
                      : `free-${chunkIndex}-${index}`
                }
                bed={bed}
                roomId={room.id}
                controls={controls}
              />
            ))}
          </ul>
          {controls && chunkIndex === chunks.length - 1 && hasRoomRequirementsWarning(room) ? (
            <div className="px-4 py-2 print:hidden">
              <RoomRequirementsWarning
                term={controls.term}
                room={room}
                canAcknowledge={controls.canEdit}
              />
            </div>
          ) : null}
        </div>
      ))}
    </RoomShell>
  )
}
