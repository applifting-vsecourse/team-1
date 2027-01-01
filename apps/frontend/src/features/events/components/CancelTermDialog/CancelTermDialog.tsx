import { useState } from "react"
import { CircleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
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
import { useEventModules } from "@/lib/event-modules"
import { termLine } from "@/lib/term-label"

import type { EventTerm } from "@/features/events/api/terms"
import { useTermCancellation } from "@/features/events/components/CancelTermDialog/hooks/useTermCancellation"

import { CancelTermDetails } from "./CancelTermDetails"

type CancelTermDialogProps = {
  eventId: string
  term: EventTerm
  onClose: () => void
  /** `cancelledApplications` is how many applications the cancellation cancelled. */
  onCancelled: (term: EventTerm, cancelledApplications: number) => void
}

/**
 * The critical, irreversible cancellation of a term and the applications in it. The
 * organizer sees how many applications it touches and must agree before the button works.
 */
// Figma (Design system v2): US-131 Před potvrzením zrušení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=22437-87722 (mobile 22437-87826)
// Figma (Design system v2): US-131 Zaškrtnutý souhlas · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=22437-87993 (mobile 22437-88099)
// Figma (Design system v2): US-131 Výsledek zrušení nelze ověřit · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=22515-96357 (mobile 22515-96465)
export function CancelTermDialog({
  eventId,
  term: listedTerm,
  onClose,
  onCancelled,
}: CancelTermDialogProps) {
  const { t } = useTranslation(["events", "common"])
  const [reason, setReason] = useState("")
  const cancellation = useTermCancellation({ eventId, listedTerm, onCancelled })
  const { term, affected, counts, isPending, isUnverified, isVerifying } = cancellation
  const { payments: hasPayments } = useEventModules(eventId)
  // The number the organizer agreed to; a different one (applications came meanwhile) voids it.
  const [agreedCount, setAgreedCount] = useState<number | null>(null)
  const isAgreed = agreedCount === affected
  const isBusy = isPending || isVerifying

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isBusy) onClose()
      }}
    >
      <DialogContent
        className="gap-4 p-4 sm:max-w-160 sm:p-6"
        closeButtonDisabled={isBusy}
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => {
          if (isBusy) event.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold tracking-tight">
            {t(isUnverified ? "terms.cancelDialog.unverifiedTitle" : "terms.cancelDialog.title")}
          </DialogTitle>
          <DialogDescription className="text-base text-foreground">
            {termLine(term)}
          </DialogDescription>
        </DialogHeader>

        {isUnverified ? (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertTitle>{t("terms.cancelDialog.unverifiedAlertTitle")}</AlertTitle>
            <AlertDescription>
              {t("terms.cancelDialog.unverifiedAlertText")}
              {cancellation.isConnectionError ? (
                <span className="block">{t("common:state.offline")}</span>
              ) : null}
            </AlertDescription>
          </Alert>
        ) : counts.error ? (
          <ErrorState
            title={t("terms.cancelDialog.refreshFailedTitle")}
            error={
              cancellation.isConnectionError ? new Error(t("common:state.offline")) : counts.error
            }
            onRetry={counts.reload}
          />
        ) : (
          <CancelTermDetails
            term={term}
            affected={affected}
            hasPayments={hasPayments}
            reason={reason}
            onReasonChange={setReason}
            isAgreed={isAgreed}
            onAgreedChange={(hasAgreed) => setAgreedCount(hasAgreed ? affected : null)}
            error={cancellation.error}
          />
        )}

        <DialogFooter>
          <Button
            variant="outline"
            size="lg"
            disabled={isBusy}
            onClick={onClose}
          >
            {t("terms.cancelDialog.back")}
          </Button>
          {isUnverified ? (
            <PendingButton
              isPending={isVerifying}
              type="button"
              size="lg"
              onClick={cancellation.verify}
            >
              {t("terms.cancelDialog.verify")}
            </PendingButton>
          ) : (
            <PendingButton
              isPending={isPending}
              type="button"
              variant="destructive"
              size="lg"
              disabled={!isAgreed || isPending || !counts.isFresh}
              onClick={() => cancellation.submit(reason)}
            >
              {t("terms.cancelDialog.confirm")}
            </PendingButton>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
