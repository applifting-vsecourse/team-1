import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import type { TermChangeOption, TermChangePreview } from "@/features/event-overview/api/termChange"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { TermChangeImpact } from "@/features/event-overview/components/OrganizerTermChange/TermChangeImpact"
import { TermSwapCapacity } from "@/features/event-overview/components/OrganizerTermChange/TermSwapCapacity"
import { TermSwapSelection } from "@/features/event-overview/components/OrganizerTermChange/TermSwapSelection"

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
  const added = preview?.added.find((row) => row.termId === nextId)
  const removed = preview?.removed.find((row) => row.termId === original.termId)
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
      <TermSwapSelection
        original={original}
        candidates={candidates}
        nextId={nextId}
        added={added}
        gender={preview?.gender}
        isPending={isPending}
        onSelect={onSelect}
      />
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
      {added?.fits === false && preview ? (
        <TermSwapCapacity
          added={added}
          gender={preview.gender}
          isConfirmed={isOverCapacityConfirmed}
          isConfirmationMissing={isMissingCapacityConfirmation}
          isPending={isPending}
          onConfirm={onConfirmCapacity}
        />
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
