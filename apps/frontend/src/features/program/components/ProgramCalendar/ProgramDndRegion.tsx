import type { ReactNode } from "react"
import { DndContext, PointerSensor, pointerWithin, useSensor, useSensors } from "@dnd-kit/core"
import { useTranslation } from "react-i18next"

import type { useProgramDrag } from "./hooks/useProgramDrag"

/** Drag and drop around a calendar whose blocks can move, with the spoken status of the move. */
export function ProgramDndRegion({
  isEnabled,
  drag,
  conflictNames,
  children,
}: {
  isEnabled: boolean
  drag: ReturnType<typeof useProgramDrag>
  conflictNames: string
  children: ReactNode
}) {
  const { t } = useTranslation("program")
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  if (!isEnabled) return children
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      accessibility={{
        screenReaderInstructions: { draggable: t("move.instructions") },
        announcements: {
          onDragStart: () => undefined,
          onDragOver: () => undefined,
          onDragEnd: () => undefined,
          onDragCancel: () => undefined,
        },
      }}
      onDragStart={({ active }) => drag.pointerStart(active.id)}
      onDragMove={drag.pointerMove}
      onDragOver={drag.pointerMove}
      onDragEnd={drag.pointerEnd}
      onDragCancel={drag.cancel}
    >
      {children}
      <p
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={
          drag.preview
            ? `text-sm ${conflictNames ? "text-destructive" : "text-muted-foreground"}`
            : "sr-only"
        }
      >
        {drag.preview &&
          (conflictNames
            ? drag.message + " " + conflictNames
            : drag.message + " " + t("move.hint"))}
      </p>
    </DndContext>
  )
}
