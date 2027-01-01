import { RoomDndLayer } from "@/features/events/components/RoomDndLayer/RoomDndLayer"

import { OverviewContent, type OverviewContentProps } from "./OverviewContent"

/** The overview; where it can be edited, people can be dragged between the rooms. */
export function OverviewSheet(props: OverviewContentProps) {
  if (!props.canEdit) return <OverviewContent {...props} />
  return (
    <RoomDndLayer dnd={props.dnd}>
      <OverviewContent {...props} />
    </RoomDndLayer>
  )
}
