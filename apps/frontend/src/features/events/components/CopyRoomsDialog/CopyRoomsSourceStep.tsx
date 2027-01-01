import { useTranslation } from "react-i18next"

import { DialogSummary, DialogSummaryItem } from "@/components/molecules/DialogSummary"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { termDates, termDatesLine } from "@/lib/term-label"

import type { CopyRoomsState } from "./hooks/useCopyRoomsDialog"

// Figma: Zkopírovat pokoje do termínu · Výběr · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28356-4838
export function CopyRoomsSourceStep({ state }: { state: CopyRoomsState }) {
  const { t } = useTranslation("events")
  const {
    sourceId,
    target,
    sourceTerms,
    sourceCount,
    sourceBeds,
    sourceExtraBeds,
    targetBeds,
    targetExtraBeds,
    hasTargetRooms,
    shouldIncludeExtraBeds,
    summary,
    modeLabel,
    hasSource,
    isReady,
    isPending,
    selectSource,
    includeExtraBeds,
  } = state
  return (
    <>
      <div className="flex min-w-0 flex-col gap-2">
        <Label htmlFor="copy-source-term">{t("rooms.copy.sourceLabel")}</Label>
        <Select
          value={sourceId}
          disabled={isPending || !hasSource}
          onValueChange={selectSource}
        >
          <SelectTrigger
            id="copy-source-term"
            className="w-full min-w-0 bg-card"
          >
            <SelectValue
              placeholder={t(hasSource ? "rooms.copy.sourcePlaceholder" : "rooms.copy.noSource")}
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
              {summary(sourceCount, sourceBeds)}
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
          <div className="flex items-center gap-3 py-2">
            <Checkbox
              id="copy-room-extra-beds"
              checked={shouldIncludeExtraBeds}
              onCheckedChange={includeExtraBeds}
              disabled={isPending}
            />
            <Label
              htmlFor="copy-room-extra-beds"
              className="text-base font-normal"
            >
              {t("rooms.copy.includeExtraBeds")}
            </Label>
          </div>
        </>
      ) : null}
    </>
  )
}
