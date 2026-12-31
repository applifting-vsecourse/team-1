import type { useDraggable } from "@dnd-kit/core"
import { GripVertical } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

export function RoomDragHandle({
  attributes,
  listeners,
  setActivatorNodeRef,
  name,
  isDisabled,
  isTeam,
  onClick,
}: Pick<ReturnType<typeof useDraggable>, "attributes" | "listeners" | "setActivatorNodeRef"> & {
  name: string
  isDisabled?: boolean
  isTeam?: boolean
  onClick: () => void
}) {
  const { t } = useTranslation("events")
  return (
    <Button
      {...attributes}
      {...listeners}
      ref={setActivatorNodeRef}
      type="button"
      variant="ghost"
      size="icon-sm"
      tooltip={false}
      disabled={isDisabled}
      aria-label={t(isTeam ? "roomAssignments.teamDragAria" : "roomAssignments.dragAria", { name })}
      // Enter and Space open the room dialog. The default drag instructions describe a keyboard sensor.
      aria-describedby={undefined}
      className="cursor-grab touch-manipulation text-muted-foreground print:hidden"
      onClick={onClick}
    >
      <GripVertical aria-hidden />
    </Button>
  )
}
