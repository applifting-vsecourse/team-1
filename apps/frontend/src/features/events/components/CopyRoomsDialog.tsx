import { useRef, useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { CopyStrategy } from "@/components/molecules/CopyStrategy"
import { DialogSummary, DialogSummaryItem } from "@/components/molecules/DialogSummary"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { termDates, termDatesLine } from "@/lib/term-label"

import {
  copyRooms,
  roomsQueryOptions,
  type RoomCopyStrategy,
  type RoomMode,
  type TermRooms,
} from "@/features/events/api/rooms"

/** What the dialog needs to know about a term it can copy from. */
export type CopyTerm = { id: string; name: string | null; startsOn: string; endsOn: string }

// Figma: #621 Zkopírovat pokoje do termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28041-19138
// Mobile: 28041-19616. The optional extra-bed checkbox is implemented in #875.
export function CopyRoomsDialog({
  target,
  sourceTerms,
  onClose,
  onCopied,
}: {
  target: TermRooms
  /** The other terms of the event with their room mode. */
  sourceTerms: (CopyTerm & { roomMode: RoomMode; roomCount: number })[]
  onClose: () => void
  onCopied: (sourceNames: string[]) => Promise<void>
}) {
  const { t } = useTranslation(["events", "common"])
  const cancelRef = useRef<HTMLButtonElement>(null)
  const [sourceId, setSourceId] = useState<string>("")
  const [strategy, setStrategy] = useState<RoomCopyStrategy>("ADD")
  const source = useQuery({
    ...roomsQueryOptions(target.eventId, sourceId),
    enabled: sourceId !== "",
  })
  const sourceRooms = source.data?.rooms ?? []
  const hasTargetRooms = target.rooms.length > 0
  const isReplacing = hasTargetRooms && strategy === "REPLACE"
  // Extra beds (přistýlky) are copied with their room (#623), so the source counts its beds with them (Σ capacity + extraBeds).
  // The target keeps its own extra beds on an add and loses them on a replace.
  const sourceExtraBeds = sourceRooms.reduce((sum, room) => sum + room.extraBeds, 0)
  const sourceBeds = sourceRooms.reduce((sum, room) => sum + room.capacity, 0) + sourceExtraBeds
  const targetExtraBeds = target.rooms.reduce((sum, room) => sum + room.extraBeds, 0)
  const resultRooms = target.rooms.length + sourceRooms.length
  const resultBeds = target.capacity.total + sourceBeds
  // The server compares names case-insensitively and refuses an ADD with a collision.
  const takenNames = new Set(target.rooms.map((room) => room.name.toLowerCase()))
  const collidingNames =
    hasTargetRooms && !isReplacing
      ? sourceRooms
          .filter((room) => takenNames.has(room.name.toLowerCase()))
          .map((room) => room.name)
      : []
  const summary = (rooms: number, beds: number) => t("rooms.copy.summary", { rooms, beds })
  const resultExtraBeds = targetExtraBeds + sourceExtraBeds
  const resultSummary = summary(resultRooms, resultBeds)
  const mutation = useMutation({
    mutationFn: () =>
      copyRooms(target.eventId, target.termId, sourceId, hasTargetRooms ? strategy : "ADD"),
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
  const isReady = sourceId !== "" && sourceRooms.length > 0
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        className="sm:max-w-160"
        closeButtonDisabled={mutation.isPending}
        aria-describedby={undefined}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          cancelRef.current?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>{t("rooms.copy.title")}</DialogTitle>
        </DialogHeader>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <Label htmlFor="copy-source-term">{t("rooms.copy.sourceLabel")}</Label>
            <Select
              value={sourceId}
              disabled={mutation.isPending || !hasSource}
              onValueChange={(id) => {
                setSourceId(id)
                setStrategy("ADD")
                mutation.reset()
              }}
            >
              <SelectTrigger
                id="copy-source-term"
                className="w-full min-w-0 bg-card"
              >
                <SelectValue
                  placeholder={t(
                    hasSource ? "rooms.copy.sourcePlaceholder" : "rooms.copy.noSource",
                  )}
                />
              </SelectTrigger>
              <SelectContent>
                {sourceTerms.map((item) => (
                  <SelectItem
                    key={item.id}
                    value={item.id}
                    disabled={item.roomMode !== target.roomMode || item.roomCount === 0}
                  >
                    {termDatesLine(item)} · {modeLabel(item.roomMode)}
                    {item.roomMode !== target.roomMode ? ` (${t("rooms.copy.modeDiffers")})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {!hasSource && (
            <Alert>
              <AlertTitle>{t("rooms.copy.noSourceTitle")}</AlertTitle>
              <AlertDescription>{t("rooms.copy.noSourceHelp")}</AlertDescription>
            </Alert>
          )}
          {sourceId && source.isPending ? (
            <p
              role="status"
              className="text-sm text-muted-foreground"
            >
              {t("common:state.loading")}
            </p>
          ) : null}
          {source.isError ? (
            <ErrorState
              title={t("rooms.loadFailed")}
              error={source.error}
              onRetry={() => void source.refetch()}
            />
          ) : null}
          {source.data && sourceRooms.length === 0 ? <p>{t("rooms.copy.emptySource")}</p> : null}
          {isReady ? (
            <>
              <DialogSummary>
                <DialogSummaryItem
                  label={t("rooms.copy.sourceHeading")}
                  note={
                    sourceExtraBeds > 0
                      ? t("rooms.copy.extraBedsNote", { count: sourceExtraBeds })
                      : undefined
                  }
                >
                  {summary(sourceRooms.length, sourceBeds)}
                </DialogSummaryItem>
                <DialogSummaryItem
                  label={t("rooms.copy.targetHeading")}
                  note={
                    targetExtraBeds > 0
                      ? t("rooms.copy.extraBedsNote", { count: targetExtraBeds })
                      : undefined
                  }
                >
                  {hasTargetRooms
                    ? summary(target.rooms.length, target.capacity.total)
                    : `${termDates(target)} · ${t("rooms.copy.targetEmpty")}`}
                </DialogSummaryItem>
              </DialogSummary>
              {!hasTargetRooms ? (
                <p>
                  {t(
                    sourceExtraBeds > 0
                      ? "rooms.copy.emptyBodyWithExtraBeds"
                      : "rooms.copy.emptyBody",
                  )}
                </p>
              ) : null}
              {hasTargetRooms ? (
                <CopyStrategy
                  label={t("rooms.copy.strategy")}
                  add={t("rooms.copy.strategyAdd")}
                  replace={t("rooms.copy.strategyReplace")}
                  value={strategy}
                  onChange={(option) => {
                    setStrategy(option)
                    mutation.reset()
                  }}
                  disabled={mutation.isPending}
                />
              ) : null}
              {hasTargetRooms ? (
                <Alert
                  role="status"
                  variant={isReplacing ? "destructive" : "default"}
                >
                  <AlertTitle
                    className={isReplacing ? "font-semibold text-field-error" : "font-semibold"}
                  >
                    {t(isReplacing ? "rooms.copy.replaceHeading" : "rooms.copy.addHeading")}
                  </AlertTitle>
                  <AlertDescription className="text-base text-foreground">
                    {isReplacing ? <div>{t("rooms.copy.replaceWarning")}</div> : null}
                    {/* PM decision in #935: a replace takes back the publication of the room assignment. */}
                    {isReplacing && target.roomsPublished ? (
                      <div>{t("rooms.copy.replaceUnpublishWarning")}</div>
                    ) : null}
                    {!isReplacing ? (
                      <div>
                        {t("rooms.copy.afterCopy")} ·{" "}
                        {resultExtraBeds > 0
                          ? t("rooms.copy.summaryWithExtraBeds", {
                              summary: resultSummary,
                              extraBeds: resultExtraBeds,
                            })
                          : resultSummary}
                      </div>
                    ) : null}
                    {collidingNames.length > 0 ? (
                      <div className="text-field-error">
                        {t("rooms.copy.collisionBody", { names: collidingNames.join(", ") })}
                      </div>
                    ) : null}
                  </AlertDescription>
                </Alert>
              ) : null}
            </>
          ) : null}
        </div>
        {mutation.isError ? (
          <ErrorState
            title={t("rooms.saveFailed")}
            error={mutation.error}
          />
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="lg"
            ref={cancelRef}
            disabled={mutation.isPending}
            onClick={onClose}
          >
            {t("rooms.copy.back")}
          </Button>
          <PendingButton
            isPending={mutation.isPending}
            size="lg"
            variant={isReplacing ? "destructive" : "default"}
            disabled={!isReady || source.isError || collidingNames.length > 0}
            onClick={() => mutation.mutate()}
          >
            {!isReady || !hasTargetRooms
              ? t("rooms.copy.emptyConfirm")
              : isReplacing
                ? t("rooms.copy.replaceConfirm")
                : t("rooms.copy.addConfirm", { count: sourceRooms.length })}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
