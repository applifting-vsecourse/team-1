import { useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import {
  copyRooms,
  roomsQueryOptions,
  type RoomCopyStrategy,
  type RoomMode,
  type TermRooms,
} from "@/features/events/api/rooms"

/** What the dialog needs to know about a term it can copy from. */
export type CopyTerm = { id: string; name: string | null; startsOn: string; endsOn: string }

export type CopyRoomsDialogProps = {
  target: TermRooms
  sourceTerms: (CopyTerm & { roomMode: RoomMode; roomCount: number })[]
  onClose: () => void
  onCloseAutoFocus?: (event: Event) => void
  onCopied: (sourceNames: string[]) => Promise<void>
}

export function useCopyRoomsDialog({
  target,
  sourceTerms,
  onClose,
  onCopied,
}: CopyRoomsDialogProps) {
  const { t } = useTranslation("events")
  const [isReviewing, setReviewing] = useState(false)
  const [sourceId, setSourceId] = useState<string>("")
  const [shouldIncludeExtraBeds, setIncludeExtraBeds] = useState(false)
  const [strategy, setStrategy] = useState<RoomCopyStrategy>("ADD")
  const source = useQuery({
    ...roomsQueryOptions(target.eventId, sourceId),
    enabled: sourceId !== "",
  })
  const sourceRooms = source.data?.rooms ?? []
  const hasTargetRooms = target.rooms.length > 0
  const isReplacing = hasTargetRooms && strategy === "REPLACE"
  const sourceExtraBeds = shouldIncludeExtraBeds
    ? sourceRooms.reduce((sum, room) => sum + room.extraBeds, 0)
    : 0
  const sourceBeds = sourceRooms.reduce((sum, room) => sum + room.capacity, 0) + sourceExtraBeds
  // The copy preview counts physical beds, including unoccupied beds in individual rooms.
  const targetBeds = target.rooms.reduce((sum, room) => sum + room.beds, 0)
  const targetExtraBeds = target.rooms.reduce((sum, room) => sum + room.extraBeds, 0)
  const resultRooms = (isReplacing ? 0 : target.rooms.length) + sourceRooms.length
  const resultBeds = (isReplacing ? 0 : targetBeds) + sourceBeds
  const resultExtraBeds = (isReplacing ? 0 : targetExtraBeds) + sourceExtraBeds
  // The server compares names case-insensitively and refuses an ADD with a collision.
  const takenNames = new Set(target.rooms.map((room) => room.name.toLowerCase()))
  const collidingNames =
    hasTargetRooms && !isReplacing
      ? sourceRooms
          .filter((room) => takenNames.has(room.name.toLowerCase()))
          .map((room) => room.name)
      : []
  const summary = (rooms: number, beds: number) => t("rooms.copy.summary", { rooms, beds })
  const withExtras = (summary: string, extraBeds: number) =>
    extraBeds > 0 ? t("rooms.copy.summaryWithExtraBeds", { summary, extraBeds }) : summary
  const resultSummary = withExtras(summary(resultRooms, resultBeds), resultExtraBeds)
  const mutation = useMutation({
    mutationFn: () =>
      copyRooms(
        target.eventId,
        target.termId,
        sourceId,
        hasTargetRooms ? strategy : "ADD",
        shouldIncludeExtraBeds,
      ),
    onSuccess: async () => {
      await onCopied(sourceRooms.map((room) => room.name))
      onClose()
    },
  })
  const modeLabel = (mode: RoomMode) =>
    t(mode === "SHARED" ? "rooms.copy.modeShared" : "rooms.copy.modeGendered")
  const hasSource = sourceTerms.some(
    (item) => item.roomMode === target.roomMode && item.roomCount > 0,
  )
  const sourceTerm = sourceTerms.find((item) => item.id === sourceId)
  const isReady = Boolean(sourceTerm && sourceRooms.length > 0)
  const selectSource = (id: string) => {
    setSourceId(id)
    setStrategy("ADD")
    setIncludeExtraBeds(false)
    mutation.reset()
  }
  const includeExtraBeds = (checked: boolean | "indeterminate") => {
    setIncludeExtraBeds(checked === true)
    mutation.reset()
  }
  const selectStrategy = (option: RoomCopyStrategy) => {
    setStrategy(option)
    mutation.reset()
  }
  const goBack = () => {
    if (isReviewing) {
      mutation.reset()
      setReviewing(false)
    } else {
      onClose()
    }
  }
  const advance = () => {
    if (isReviewing) mutation.mutate()
    else setReviewing(true)
  }

  return {
    isReviewing,
    sourceId,
    sourceTerms,
    sourceTerm,
    source,
    sourceCount: sourceRooms.length,
    target,
    hasSource,
    isReady,
    isReplacing,
    hasTargetRooms,
    shouldIncludeExtraBeds,
    strategy,
    sourceExtraBeds,
    targetExtraBeds,
    sourceBeds,
    targetBeds,
    collidingNames,
    resultSummary,
    summary,
    withExtras,
    modeLabel,
    selectSource,
    includeExtraBeds,
    selectStrategy,
    goBack,
    advance,
    isPending: mutation.isPending,
    error: mutation.error,
  }
}

export type CopyRoomsState = ReturnType<typeof useCopyRoomsDialog>
