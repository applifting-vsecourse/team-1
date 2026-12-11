import { useId } from "react"
import { useQuery } from "@tanstack/react-query"
import { Check, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { CheckboxRow } from "@/components/molecules/CheckboxRow"
import { Button } from "@/components/ui/button"

import { roomsQueryOptions } from "@/features/events/api/rooms"

// Figma: Co se duplikuje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-288109 (mobile 28351-288586).
export function TermDuplicationSummary({
  eventId,
  termId,
  shouldIncludeExtraBeds,
  onIncludeExtraBedsChange,
  isDisabled,
}: {
  eventId: string
  termId: string
  shouldIncludeExtraBeds: boolean
  onIncludeExtraBedsChange: (shouldIncludeExtraBeds: boolean) => void
  isDisabled: boolean
}) {
  const { t } = useTranslation(["events", "common"])
  const id = useId()
  const { data, isError, isFetching, refetch } = useQuery(roomsQueryOptions(eventId, termId))
  const extraBeds = shouldIncludeExtraBeds
    ? (data?.rooms.reduce((sum, room) => sum + room.extraBeds, 0) ?? 0)
    : 0
  const summary = data
    ? t(
        extraBeds > 0
          ? "terms.batch.duplicateCapacityWithExtraBeds"
          : "terms.batch.duplicateCapacity",
        {
          mode: t(data.roomMode === "GENDERED" ? "rooms.genderedMode" : "rooms.sharedMode"),
          rooms: data.rooms.length,
          beds: data.rooms.reduce((sum, room) => sum + room.capacity, extraBeds),
        },
      )
    : isError
      ? t("rooms.loadFailed")
      : t("common:state.loading")

  return (
    <div className="flex flex-col gap-2 rounded-lg bg-wash p-4">
      <div className="flex items-start gap-2">
        <Check
          aria-hidden
          className="size-5 shrink-0 text-muted-foreground"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{t("terms.batch.duplicates")}</p>
          <p
            id={`${id}-capacity`}
            role="status"
            className="text-sm text-muted-foreground"
          >
            {summary}
          </p>
          {isError && !data ? (
            <Button
              type="button"
              variant="link"
              size="sm"
              className="px-0"
              disabled={isFetching || isDisabled}
              onClick={() => void refetch()}
            >
              {t("common:state.retry")}
            </Button>
          ) : null}
          <CheckboxRow
            id={`${id}-extra-beds`}
            label={t("terms.batch.includeExtraBeds")}
            aria-describedby={`${id}-capacity`}
            checked={shouldIncludeExtraBeds}
            onCheckedChange={(checked) => onIncludeExtraBedsChange(checked === true)}
            disabled={isDisabled}
          />
        </div>
      </div>
      <div className="flex items-start gap-2">
        <X
          aria-hidden
          className="size-5 shrink-0 text-muted-foreground"
        />
        <p className="text-sm font-medium">{t("terms.batch.doesNotDuplicate")}</p>
      </div>
    </div>
  )
}
