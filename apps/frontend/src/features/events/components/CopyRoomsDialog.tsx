import { useRef, useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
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

// Figma (Design system v2): #875 Kopírování pokojů · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28027-9029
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
  const { t } = useTranslation("events")
  const cancelRef = useRef<HTMLButtonElement>(null)
  const [isPreview, setPreview] = useState(false)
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
                setPreview(false)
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
          {source.isError ? (
            <ErrorState
              title={t("rooms.loadFailed")}
              error={source.error}
            />
          ) : null}
          {source.data && sourceRooms.length === 0 ? <p>{t("rooms.copy.emptySource")}</p> : null}
          {isPreview && isReady ? (
            <div className="flex min-w-0 flex-col gap-4">
              <dl
                className="grid gap-4 sm:grid-cols-2"
                aria-live="polite"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <dt className="text-sm text-muted-foreground">
                    {t(hasTargetRooms ? "rooms.copy.sourceHeading" : "rooms.copy.source")}
                  </dt>
                  <dd>
                    {summary(sourceRooms.length, sourceBeds)}
                    {sourceExtraBeds > 0 && (
                      <span className="block text-sm text-muted-foreground">
                        {t("rooms.copy.extraBedsNote", { count: sourceExtraBeds })}
                      </span>
                    )}
                  </dd>
                </div>
                <div className="flex min-w-0 flex-col gap-1">
                  <dt className="text-sm text-muted-foreground">
                    {t(hasTargetRooms ? "rooms.copy.targetHeading" : "rooms.copy.target")}
                  </dt>
                  <dd>
                    {hasTargetRooms
                      ? summary(target.rooms.length, targetBeds)
                      : `${termDates(target)} · ${t("rooms.copy.targetEmpty")}`}
                    {targetExtraBeds > 0 && (
                      <span className="block text-sm text-muted-foreground">
                        {t("rooms.copy.extraBedsNote", { count: targetExtraBeds })}
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
              {hasTargetRooms && (
                <RadioGroup
                  value={strategy}
                  onValueChange={(value) => setStrategy(value as RoomCopyStrategy)}
                  aria-label={t("rooms.copy.strategy")}
                  className="gap-1"
                  disabled={mutation.isPending}
                >
                  {(["ADD", "REPLACE"] as const).map((option) => (
                    <div
                      key={option}
                      className="flex items-center gap-3 py-2"
                    >
                      <RadioGroupItem
                        id={`copy-strategy-${option}`}
                        value={option}
                      />
                      <Label
                        htmlFor={`copy-strategy-${option}`}
                        className="text-base font-normal"
                      >
                        {t(
                          option === "ADD"
                            ? "rooms.copy.strategyAdd"
                            : "rooms.copy.strategyReplace",
                        )}
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              )}
              <div className="flex items-center gap-3 py-2">
                <Checkbox
                  id="copy-room-extra-beds"
                  checked={shouldIncludeExtraBeds}
                  onCheckedChange={(checked) => setIncludeExtraBeds(checked === true)}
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
                <>
                  <Alert
                    variant={isReplacing ? "destructive" : "default"}
                    role="status"
                    className="text-base"
                  >
                    <AlertTitle
                      className={isReplacing ? "font-semibold text-field-error" : "font-semibold"}
                    >
                      {t(isReplacing ? "rooms.copy.replaceHeading" : "rooms.copy.addHeading")}
                    </AlertTitle>
                    <AlertDescription className="text-base text-foreground">
                      {t(isReplacing ? "rooms.copy.replaceBody" : "rooms.copy.addBody", {
                        count: target.rooms.length,
                        summary: resultSummary,
                      })}
                    </AlertDescription>
                  </Alert>
                  {collidingNames.length ? (
                    <Alert variant="destructive">
                      <AlertTitle>{t("rooms.copy.collisionHeading")}</AlertTitle>
                      <AlertDescription>
                        {t("rooms.copy.collisionBody", { names: collidingNames.join(", ") })}
                      </AlertDescription>
                    </Alert>
                  ) : null}
                </>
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
            </div>
          ) : null}
        </div>
        {mutation.isError ? (
          <ErrorState
            title={t("rooms.saveFailed")}
            error={mutation.error}
          />
        ) : null}
        <DialogFooter>
          {isPreview ? (
            <Button
              variant="outline"
              size="lg"
              ref={cancelRef}
              disabled={mutation.isPending}
              onClick={() => {
                setPreview(false)
                mutation.reset()
              }}
            >
              {t("rooms.copy.back")}
            </Button>
          ) : (
            <Button
              ref={cancelRef}
              onClick={onClose}
              variant="outline"
              size="lg"
              className="sm:w-38"
              disabled={mutation.isPending}
            >
              {t("rooms.copy.cancel")}
            </Button>
          )}

          <PendingButton
            isPending={mutation.isPending}
            size="lg"
            className="sm:w-auto"
            disabled={!isReady || mutation.isPending}
            onClick={() => {
              if (isPreview) mutation.mutate()
              else setPreview(true)
            }}
          >
            {!isPreview
              ? t("rooms.copy.preview")
              : !hasTargetRooms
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
