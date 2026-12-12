import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { participantName } from "@/features/events/components/room-assignment-labels"

// Figma (Design system v2): Spolubydlící po najetí · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28227-46675 (360 px: 28227-46972)
export function IndividualRequestRoom({
  room,
  participantId,
}: {
  room: AssignmentRoom
  participantId: string
}) {
  const { t } = useTranslation("events")
  const roommates = room.participants.filter((person) => person.applicationTermId !== participantId)
  const title = t("individualRequests.roommates", { room: room.name })
  const names = roommates.length ? (
    <ul className="space-y-1">
      {roommates.map((person) => (
        <li key={person.applicationTermId}>{participantName(person)}</li>
      ))}
    </ul>
  ) : (
    <p>{t("individualRequests.noRoommates")}</p>
  )
  const buttonClass =
    "-mx-2 h-auto min-h-control max-w-full justify-start px-2 text-left wrap-anywhere whitespace-normal lg:min-h-8"
  return (
    <>
      <div className="hidden lg:pointer-fine:block">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className={buttonClass}
              >
                {room.name}
              </Button>
            </TooltipTrigger>
            <TooltipContent
              side="bottom"
              align="start"
              sideOffset={4}
              className="max-w-80 rounded-lg border border-border-strong bg-card p-3 text-sm text-foreground shadow-hard [&>span]:hidden"
            >
              <p className="mb-2 font-semibold">{title}</p>
              {names}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      <div className="lg:pointer-fine:hidden">
        <Sheet>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              className={buttonClass}
            >
              {room.name}
            </Button>
          </SheetTrigger>
          <SheetContent
            side="bottom"
            aria-describedby={undefined}
            className="max-h-dvh gap-3 overflow-y-auto rounded-t-xl border bg-card p-4"
          >
            <SheetTitle className="pr-10">{title}</SheetTitle>
            {names}
          </SheetContent>
        </Sheet>
      </div>
    </>
  )
}
