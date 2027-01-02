import type { ReactNode } from "react"

import { DropShell } from "./DropShell"
import type { RoomControls } from "./types"

/** A room is a drop target while a person is dragged (a full one asks for an extra bed). */
export function RoomShell({
  roomId,
  controls,
  className,
  children,
}: {
  roomId: string
  controls?: RoomControls
  className: string
  children: ReactNode
}) {
  return controls?.canEdit ? (
    <DropShell
      roomId={roomId}
      controls={controls}
      className={className}
    >
      {children}
    </DropShell>
  ) : (
    <div className={className}>{children}</div>
  )
}
