import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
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

import type { PaymentApplication } from "@/features/event-overview/api/payments"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { useWithdrawal } from "@/features/event-overview/components/OrganizerWithdrawal/hooks/useWithdrawal"
import { hasNoBedImpact } from "@/features/event-overview/components/OrganizerWithdrawal/lib/withdrawal"
import { WithdrawalImpact } from "@/features/event-overview/components/OrganizerWithdrawal/WithdrawalImpact"
import { WithdrawalSubstitutes } from "@/features/event-overview/components/OrganizerWithdrawal/WithdrawalSubstitutes"
import { WithdrawalTermSelect } from "@/features/event-overview/components/OrganizerWithdrawal/WithdrawalTermSelect"

/**
 * An organizer withdraws a participant from one term or from the whole application. The
 * financial impact per term is shown before confirming (read from the server, nothing is
 * written); no reason is asked, the change is logged by the system with the organizer.
 * Beds are not shown.
 */
export function OrganizerWithdrawal({
  applicationId,
  application,
  terms,
  initialTermId,
  onSaved,
  onClose,
}: {
  applicationId: string
  application: Pick<PaymentApplication, "firstName" | "lastName" | "eventId"> | undefined
  /** Active terms only (neither cancelled nor archived). */
  terms: TermStatusDetail[]
  /** The term the dialog opens on; null withdraws from the whole application. */
  initialTermId: string | null
  onSaved?: () => void
  onClose: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const { payments: hasPayments } = useEventModules(application?.eventId ?? "")
  const { isWhole, termId, setTermId, preview, impactRows, mutation } = useWithdrawal({
    applicationId,
    terms,
    initialTermId,
    onSaved,
    onClose,
  })
  const subject = application ? `${application.firstName} ${application.lastName}` : null
  const title = t(isWhole ? "withdrawal.wholeTitle" : "withdrawal.title")
  const isWaitlistWithdrawal = impactRows.length === 1 && impactRows[0]?.status === "WAITLISTED"
  const isWithoutImpact = !isWhole && hasNoBedImpact(impactRows)
  const submitLabel = !isWhole
    ? t(isWaitlistWithdrawal ? "withdrawal.submitWaitlist" : "withdrawal.submit")
    : terms.length === 2
      ? t("withdrawal.submitWholeTwo")
      : t("withdrawal.submitWholeAll")

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] max-w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-160">
        <div className="flex [scrollbar-width:thin] flex-col gap-6 overflow-y-auto p-6">
          <DialogHeader>
            <DialogTitle className="text-2xl">{title}</DialogTitle>
            <DialogDescription className="sr-only">{subject ?? title}</DialogDescription>
          </DialogHeader>
          {application ? <p className="text-lg font-semibold text-foreground">{subject}</p> : null}
          {!isWhole ? (
            <WithdrawalTermSelect
              terms={terms}
              value={termId}
              onChange={setTermId}
            />
          ) : null}
          {preview.error ? (
            <p
              role="alert"
              className="text-sm text-destructive"
            >
              {t("withdrawal.errorTitle")}
            </p>
          ) : null}
          {preview.data ? (
            <WithdrawalImpact
              title={t(isWhole ? "withdrawal.wholeImpactTitle" : "withdrawal.impactTitle")}
              rows={impactRows}
              terms={terms}
              hasPayments={hasPayments}
            />
          ) : null}
          <WithdrawalSubstitutes
            rows={impactRows}
            terms={terms}
          />
          {isWithoutImpact || hasPayments ? (
            <Alert>
              <TriangleAlert aria-hidden />
              <AlertTitle className="line-clamp-none">
                {t(isWithoutImpact ? "withdrawal.waitlistImpact" : "withdrawal.noRefundTitle")}
              </AlertTitle>
              {!isWithoutImpact && (
                <AlertDescription>{t("withdrawal.noRefundDescription")}</AlertDescription>
              )}
            </Alert>
          ) : null}
          {mutation.error ? (
            <p
              role="alert"
              className="text-sm text-destructive"
            >
              {mutation.error.message}
            </p>
          ) : null}
          {/* One row on a phone, so the footer never falls below the dialog's fold. */}
          <DialogFooter className="flex-row">
            <Button
              variant="outline"
              size="lg"
              disabled={mutation.isPending}
              onClick={onClose}
            >
              {t("withdrawal.back")}
            </Button>
            <PendingButton
              isPending={mutation.isPending}
              variant="destructive"
              size="lg"
              className="flex-1"
              disabled={!preview.data || mutation.isPending}
              onClick={() => mutation.mutate()}
            >
              {submitLabel}
            </PendingButton>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
