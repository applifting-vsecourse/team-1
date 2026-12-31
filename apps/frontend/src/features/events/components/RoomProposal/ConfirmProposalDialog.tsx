import { AlertTriangle } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { DialogSummary, DialogSummaryItem } from "@/components/molecules/DialogSummary"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

type ProposalSummary = { assigned: number; moves: number; unplaced: number; wishes: number }

// Figma: Uložit rozdělení po zveřejnění · varování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28126-26613 (360 px: 28126-27088)
// Figma: Uložit rozdělení s přesuny · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28136-34466 (mobile 28136-34983)
// Figma: #621 Uložit rozdělení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28041-19883
// Figma: #621 Zahodit návrh · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28047-26179
// Mobile: 28041-20348 (save), 28047-26618 (discard).
export function ConfirmProposalDialog({
  summary,
  isPending = false,
  isPublished = false,
  error,
  onClose,
  onConfirm,
}: {
  summary?: ProposalSummary
  isPending?: boolean
  isPublished?: boolean
  error?: Error | null
  onClose: () => void
  onConfirm: () => void
}) {
  const { t } = useTranslation("events")
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        className={
          isPublished
            ? "max-sm:top-auto max-sm:bottom-4 max-sm:translate-y-0 sm:max-w-160"
            : "sm:max-w-160"
        }
        closeButtonDisabled={isPending}
        {...(summary ? { "aria-describedby": undefined } : {})}
      >
        <DialogHeader>
          <DialogTitle>
            {t(summary ? "roomProposal.saveTitle" : "roomProposal.discardTitle")}
          </DialogTitle>
        </DialogHeader>
        {summary && isPublished ? (
          <div className="flex flex-col gap-4">
            <Alert variant="warning">
              <AlertTriangle aria-hidden />
              <AlertTitle className="text-base font-semibold">
                {t("roomProposal.publishedTitle")}
              </AlertTitle>
              <AlertDescription className="text-foreground">
                {t("roomProposal.publishedDescription")}
              </AlertDescription>
            </Alert>
            <p>{t("roomProposal.publishedSummary", summary)}</p>
          </div>
        ) : summary ? (
          <div className="flex flex-col gap-4">
            <DialogSummary>
              <DialogSummaryItem label={t("roomProposal.saveAssignments")}>
                {t("roomProposal.saveParticipants", { count: summary.assigned })}
              </DialogSummaryItem>
              {summary.moves > 0 ? (
                <DialogSummaryItem label={t("roomProposal.moves")}>
                  {summary.moves}
                </DialogSummaryItem>
              ) : null}
              <DialogSummaryItem label={t("roomProposal.saveNoBed")}>
                {t("roomProposal.saveParticipants", { count: summary.unplaced })}
              </DialogSummaryItem>
            </DialogSummary>
            <dl className="rounded-lg bg-wash p-4">
              <DialogSummaryItem label={t("roomProposal.saveWishes")}>
                {t("roomProposal.saveWishesCount", { count: summary.wishes })}
              </DialogSummaryItem>
            </dl>
          </div>
        ) : (
          <DialogDescription>{t("roomProposal.discardDescription")}</DialogDescription>
        )}
        {error ? (
          <ErrorState
            title={t("roomProposal.saveFailed")}
            error={error}
          />
        ) : null}
        <DialogFooter>
          <Button
            variant="outline"
            size="lg"
            disabled={isPending}
            onClick={onClose}
          >
            {t(isPublished ? "roomProposal.publishedBack" : "roomProposal.back")}
          </Button>
          <PendingButton
            isPending={isPending}
            type="button"
            size="lg"
            variant={summary ? "default" : "destructive"}
            onClick={onConfirm}
          >
            {t(summary ? "roomProposal.save" : "roomProposal.discard")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
