import { useState, type ReactNode } from "react"

import { TooltipProvider } from "@/components/ui/tooltip"

import { useIsAgendaViewport } from "./hooks/useIsAgendaViewport"
import { ProgramDayAgenda } from "./ProgramDayAgenda"
import { ProgramTimeline, type CalendarProps } from "./ProgramTimeline"

export function ProgramCalendar({
  compactView,
  onDayChange,
  shownDay,
  ...props
}: CalendarProps & {
  compactView?: ReactNode
  onDayChange?: (day: string) => void
  shownDay?: string
}) {
  const [selectedDay, setSelectedDay] = useState(props.term.startsOn)
  const isCompact = useIsAgendaViewport()
  if (!isCompact) {
    return (
      <TooltipProvider delayDuration={350}>
        <ProgramTimeline {...props} />
      </TooltipProvider>
    )
  }

  return (
    compactView ?? (
      <ProgramDayAgenda
        term={props.term}
        movingBlockId={props.movingBlockId}
        onSelect={props.onSelect}
        selectedDay={shownDay ?? selectedDay}
        onAction={props.onAction}
        highlightedId={props.copyHighlight?.id}
        onCopyDay={props.onCopyDay}
        onDayChange={(day) => {
          setSelectedDay(day)
          onDayChange?.(day)
        }}
      />
    )
  )
}
