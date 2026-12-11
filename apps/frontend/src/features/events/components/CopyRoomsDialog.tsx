import { useRef, useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { CopyStrategy } from "@/components/molecules/CopyStrategy"
import { DialogSummary, DialogSummaryItem } from "@/components/molecules/DialogSummary"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
// Figma: #875 Optional extra beds · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28027-9029
// Figma (Design system v2): Zkopírovat pokoje · přidat https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28241-51877 (360 px: 28241-53116), nahradit https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28241-52288 (360 px: 28241-53316)
export function CopyRoomsDialog({
  target,
  sourceTerms,
  onClose,
  onCloseAutoFocus,
  onCopied,
}: {
  target: TermRooms
  /** The other terms of the event with their room mode. */
  sourceTerms: (CopyTerm & { roomMode: RoomMode; roomCount: number })[]
  onClose: () => void
  onCloseAutoFocus?: (event: Event) => void
  onCopied: (sourceNames: string[]) => Promise<void>
}) {
  const { t } = useTranslation(["events", "common"])
  const cancelRef = useRef<HTMLButtonElement>(null)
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
  const resultSummary = resultExtraBeds
    ? t("rooms.copy.summaryWithExtraBeds", {
        summary: summary(resultRooms, resultBeds),
        extraBeds: resultExtraBeds,
      })
    : summary(resultRooms, resultBeds)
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
  const isReady = sourceId !== "" && sourceRooms.length > 0
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        onCloseAutoFocus={onCloseAutoFocus}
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
                setIncludeExtraBeds(false)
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
                  label={t(hasTargetRooms ? "rooms.copy.sourceHeading" : "rooms.copy.source")}
                  note={
                    sourceExtraBeds > 0
                      ? t("rooms.copy.extraBedsNote", { count: sourceExtraBeds })
                      : undefined
                  }
                >
                  {summary(sourceRooms.length, sourceBeds)}
                </DialogSummaryItem>
                <DialogSummaryItem
                  label={t(hasTargetRooms ? "rooms.copy.targetHeading" : "rooms.copy.target")}
                  note={
                    targetExtraBeds > 0
                      ? t("rooms.copy.extraBedsNote", { count: targetExtraBeds })
                      : undefined
                  }
                >
                  {hasTargetRooms
                    ? summary(target.rooms.length, targetBeds)
                    : `${termDates(target)} · ${t("rooms.copy.targetEmpty")}`}
                </DialogSummaryItem>
              </DialogSummary>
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
              <div className="flex items-center gap-3 py-2">
                <Checkbox
                  id="copy-room-extra-beds"
                  checked={shouldIncludeExtraBeds}
                  onCheckedChange={(checked) => {
                    setIncludeExtraBeds(checked === true)
                    mutation.reset()
                  }}
                  disabled={mutation.isPending}
                />
                <Label
                  htmlFor="copy-room-extra-beds"
                  className="text-base font-normal"
                >
                  {t("rooms.copy.includeExtraBeds")}
                </Label>
              </div>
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
                    <div>
                      {isReplacing
                        ? t("rooms.copy.replaceBody", { summary: resultSummary })
                        : t("rooms.copy.addBody", { summary: resultSummary })}
                    </div>
                    {/* PM decision: a replace takes back the publication of the room assignment. */}
                    {isReplacing && target.roomsPublished ? (
                      <div>{t("rooms.copy.replaceUnpublishWarning")}</div>
                    ) : null}
                    {collidingNames.length > 0 ? (
                      <div className="text-field-error">
                        {t("rooms.copy.collisionBody", { names: collidingNames.join(", ") })}
                      </div>
                    ) : null}
                  </AlertDescription>
                </Alert>
              ) : (
                <dl className="flex min-w-0 flex-col gap-1 rounded-lg bg-wash p-4">
                  <dt className="text-sm text-muted-foreground">{t("rooms.copy.copiedHeading")}</dt>
                  <dd>
                    {target.roomMode === "SHARED"
                      ? t(
                          shouldIncludeExtraBeds
                            ? "rooms.copy.copiedBodySharedWithExtraBeds"
                            : "rooms.copy.copiedBodyShared",
                        )
                      : t(
                          shouldIncludeExtraBeds
                            ? "rooms.copy.copiedBodyWithExtraBeds"
                            : "rooms.copy.copiedBody",
                        )}
                  </dd>
                </dl>
              )}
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
