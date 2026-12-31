import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"

import { roomGroupOptionsQuery } from "@/features/events/api/room-assignments"
import { LoadedRoomGroup } from "@/features/events/components/RoomGroupDialog/LoadedRoomGroup"
import type { GroupPickerProps } from "@/features/events/components/RoomGroupDialog/RoomGroupPicker"

export type RoomGroupDialogProps = GroupPickerProps & {
  eventId: string
  termId: string
  roomId: string
}

// Figma: Dialog přiřazení pokoje napříč termíny · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-68319
// Mobil 28404-70622 · vlastní výběr 28404-71041 / 28404-71421 · zámek 28404-72808 / 28404-73089
export function RoomGroupDialog(props: RoomGroupDialogProps) {
  const { t } = useTranslation("events")
  const query = useQuery(roomGroupOptionsQuery(props.eventId, props.termId, props.roomId))
  const [revision, setRevision] = useState(0)
  const reload = async () => {
    const result = await query.refetch()
    if (result.isSuccess) setRevision((current) => current + 1)
  }
  if (query.isFetchedAfterMount && !query.isError && query.data) {
    return (
      <LoadedRoomGroup
        key={revision}
        options={query.data}
        onReload={reload}
        {...props}
      />
    )
  }
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) props.onClose()
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        onCloseAutoFocus={props.onCloseAutoFocus}
      >
        <DialogTitle>{t("roomGroup.title", { room: props.roomName })}</DialogTitle>
        {query.isError ? (
          <ErrorState
            title={t("roomAssignments.loadFailed")}
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <LoadingState />
        )}
      </DialogContent>
    </Dialog>
  )
}
