import { Minus, Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import { MAX_SERIES_COUNT } from "@/features/events/lib/batch-term-dates"

import { BatchTermFieldError } from "./BatchTermFieldError"
import type { BatchTermState } from "./useBatchTermDialog"

export function TermSeriesCountField({ id, state }: { id: string; state: BatchTermState }) {
  const { t } = useTranslation("events")
  const { count, countText, setCountText, hasCountError, isValidCount, isPending } = state
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={`${id}-count`}>{t("terms.batch.seriesCount")}</Label>
      <div className="relative">
        <Input
          id={`${id}-count`}
          type="text"
          inputMode="numeric"
          required
          value={countText}
          disabled={isPending}
          onChange={(event) => setCountText(event.target.value)}
          aria-invalid={hasCountError}
          aria-describedby={`${id}-count-hint`}
          className="pr-22"
        />
        <div className="absolute inset-y-0 right-1 flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={isPending || !isValidCount || count === 1}
            aria-label={t("terms.batch.decreaseCount")}
            onClick={() => setCountText(String(count - 1))}
          >
            <Minus aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={isPending || !isValidCount || count === MAX_SERIES_COUNT}
            aria-label={t("terms.batch.increaseCount")}
            onClick={() => setCountText(String(count + 1))}
          >
            <Plus aria-hidden />
          </Button>
        </div>
      </div>
      {hasCountError ? (
        <BatchTermFieldError id={`${id}-count-hint`}>
          {t("terms.batch.invalidCount")}
        </BatchTermFieldError>
      ) : (
        <p
          id={`${id}-count-hint`}
          className="text-sm text-muted-foreground"
        >
          {t("terms.batch.countHelp")}
        </p>
      )}
    </div>
  )
}
