import { useId } from "react"
import { ArrowRight, TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DialogContent,
  DialogDescription,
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
import { termLine } from "@/lib/term-label"

import type { TermChangeOption, TermChangePreview } from "@/features/event-overview/api/termChange"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { TermChangeImpact } from "@/features/event-overview/components/TermChangeImpact"

// Figma (Design system v2): Změnit termín · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28357-40186 (360 px: 28357-40643, full: 28357-41013 / 28357-41476)
export function TermSwapDialog({
  description,
  original,
  candidates,
  nextId,
  preview,
  hasPreviewError,
  isPending,
  isMissingCapacityConfirmation,
  isOverCapacityConfirmed,
  errorMessage,
  onSelect,
  onConfirmCapacity,
  onClose,
  onSubmit,
}: {
  description: string
  original: TermStatusDetail
  candidates: TermChangeOption[]
  nextId: string
  preview: TermChangePreview | undefined
  hasPreviewError: boolean
  isPending: boolean
  isMissingCapacityConfirmation: boolean
  isOverCapacityConfirmed: boolean
  errorMessage: string | null
  onSelect: (id: string) => void
  onConfirmCapacity: (isChecked: boolean) => void
  onClose: () => void
  onSubmit: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const selectId = useId()
  const capacityId = useId()
  const capacityErrorId = useId()
  const added = preview?.added.find((row) => row.termId === nextId)
  const removed = preview?.removed.find((row) => row.termId === original.termId)
  const shouldConfirmCapacity = added?.fits === false
  return (
    <DialogContent
      className="gap-5 p-5 sm:max-w-170 sm:p-6"
      closeButtonDisabled={isPending}
    >
      <DialogHeader className="gap-1!">
        <DialogTitle>{t("termChange.title")}</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          {description}
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">{t("termChange.original")}</p>
          <p className="flex min-h-control items-center rounded-md bg-muted px-4 py-2">
            {termLine(original)}
          </p>
        </div>
        <ArrowRight
          aria-hidden
          className="ml-4 size-5 rotate-90 text-muted-foreground sm:mt-10 sm:ml-0 sm:rotate-0"
        />
        <div className="flex min-w-0 flex-col gap-2">
          <Label htmlFor={selectId}>{t("termChange.next")} *</Label>
          <Select
            value={nextId}
            required
            disabled={isPending}
            onValueChange={onSelect}
          >
            <SelectTrigger
              id={selectId}
              className="w-full"
            >
              <SelectValue placeholder={t("termChange.pick")} />
            </SelectTrigger>
            <SelectContent>
              {candidates.map((candidate) => (
                <SelectItem
                  key={candidate.id}
                  value={candidate.id}
                >
                  {termLine(candidate)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {added && preview ? (
            <p className="text-sm text-muted-foreground">
              {t(`termChange.impact.availableBeds.${preview.gender}`, {
                free: Math.max(0, added.genderFree),
                capacity: added.genderCapacity,
              })}
            </p>
          ) : null}
        </div>
      </div>
      {hasPreviewError ? (
        <p
          role="alert"
          className="text-sm text-field-error"
        >
          {t("termChange.impact.errorTitle")}
        </p>
      ) : null}
      {added && removed ? (
        <TermChangeImpact
          added={added}
          removed={removed}
          originalPrice={original.priceCzk}
        />
      ) : null}
      {shouldConfirmCapacity && preview ? (
        <>
          <Alert variant="warning">
            <AlertTitle>{t("termChange.full.alertTitle")}</AlertTitle>
            <AlertDescription className="text-foreground">
              {t(`termChange.full.genderOccupancy.${preview.gender}`, {
                occupied: added.genderCapacity - added.genderFree,
                capacity: added.genderCapacity,
                next: added.genderCapacity - added.genderFree + 1,
              })}
            </AlertDescription>
          </Alert>
          <div className="flex items-center gap-3">
            <Checkbox
              id={capacityId}
              checked={isOverCapacityConfirmed}
              disabled={isPending}
              aria-invalid={isMissingCapacityConfirmation || undefined}
              aria-describedby={isMissingCapacityConfirmation ? capacityErrorId : undefined}
              onCheckedChange={(checked) => onConfirmCapacity(checked === true)}
            />
            <Label
              htmlFor={capacityId}
              className="text-base font-normal"
            >
              {t("termChange.full.confirm")}
            </Label>
          </div>
          {isMissingCapacityConfirmation ? (
            <p
              id={capacityErrorId}
              role="alert"
              className="text-sm text-field-error"
            >
              {t("termChange.full.capacityError")}
            </p>
          ) : null}
        </>
      ) : null}
      {added && removed ? (
        // Information, not a warning: a screen reader must not announce it as an alert.
        <Alert role="note">
          <TriangleAlert
            aria-hidden
            className="text-muted-foreground"
          />
          <AlertTitle>{t("termChange.impact.noTransfer")}</AlertTitle>
          <AlertDescription>{t("termChange.impact.noAutomaticRefund")}</AlertDescription>
        </Alert>
      ) : null}
      {errorMessage ? (
        <p
          role="alert"
          className="text-sm text-field-error"
        >
          {errorMessage}
        </p>
      ) : null}
      <DialogFooter className="sm:*:min-w-52 sm:*:flex-none">
        <Button
          variant="outline"
          size="lg"
          disabled={isPending}
          onClick={onClose}
        >
          {t("termChange.cancel")}
        </Button>
        <PendingButton
          isPending={isPending}
          size="lg"
          disabled={!added || !removed || hasPreviewError}
          onClick={onSubmit}
        >
          {t("termChange.submit")}
        </PendingButton>
      </DialogFooter>
    </DialogContent>
  )
}
