import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"

import { RoomAssignmentConfirmation } from "@/features/events/components/RoomAssignmentConfirmation"

// Figma: Smazat zamčený pokoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-237334 (mobile 28331-237865)
export function LockedRoomDeleteDialog({
  name,
  capacityImpact,
  isPending,
  error,
  onConfirm,
  onClose,
  onCloseAutoFocus,
}: {
  name: string
  capacityImpact?: string
  isPending: boolean
  error: Error | null
  onConfirm: () => void
  onClose: () => void
  onCloseAutoFocus?: (event: Event) => void
}) {
  const { t } = useTranslation("events")
  return (
    <RoomAssignmentConfirmation
      isRoomLock
      isDestructive
      isPending={isPending}
      title={t("roomLock.title", { room: name })}
      description={
        <>
          {t("roomLock.deleteDescription", { room: name })}
          {capacityImpact ? (
            <>
              <br />
              {capacityImpact}
            </>
          ) : null}
        </>
      }
      action={t("rooms.delete")}
      cancelLabel={t("rooms.keep")}
      error={
        error ? (
          <ErrorState
            title={t("rooms.saveFailed")}
            error={error}
          />
        ) : null
      }
      onClose={onClose}
      onConfirm={onConfirm}
      onCloseAutoFocus={onCloseAutoFocus}
    />
  )
}
