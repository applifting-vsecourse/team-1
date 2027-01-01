import { ArrowLeftRight, RotateCcw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Dialog, DialogTrigger } from "@/components/ui/dialog"

import type { PaymentApplication } from "@/features/event-overview/api/payments"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { useTermChange } from "@/features/event-overview/components/OrganizerTermChange/hooks/useTermChange"
import { TermAddDialog } from "@/features/event-overview/components/OrganizerTermChange/TermAddDialog"
import { TermSwapDialog } from "@/features/event-overview/components/OrganizerTermChange/TermSwapDialog"
import { TermActionButton } from "@/features/event-overview/components/TermActionButton"

/**
 * Organizer changes share a preview and mutation. Adding and restoring confirm capacity in place.
 */
export function OrganizerTermChange({
  applicationId,
  application,
  term,
  existingTermIds = [],
  triggerClassName,
  isIconTrigger = false,
}: {
  applicationId: string
  application: Pick<PaymentApplication, "firstName" | "lastName" | "code"> | undefined
  /** A current term to swap, a cancelled term to restore, or null to add a new term. */
  term: TermStatusDetail | null
  existingTermIds?: string[]
  triggerClassName?: string
  isIconTrigger?: boolean
}) {
  const { t } = useTranslation("eventOverview")
  const change = useTermChange({ applicationId, term, existingTermIds })
  const { action, candidates, isPending } = change
  const isRestore = action === "restore"
  const actionLabel = t(action === "swap" ? "termChange.trigger" : `termChange.${action}.label`)

  if (candidates.length === 0) return null

  return (
    <Dialog
      open={change.isOpen}
      onOpenChange={(isNowOpen) => {
        if (isNowOpen) change.open()
        else if (!isPending) change.close()
      }}
    >
      <DialogTrigger asChild>
        {isIconTrigger ? (
          <TermActionButton label={actionLabel}>
            {isRestore ? <RotateCcw aria-hidden /> : <ArrowLeftRight aria-hidden />}
          </TermActionButton>
        ) : (
          <Button
            variant={action === "swap" ? "ghost" : "outline"}
            size="lg"
            className={triggerClassName}
          >
            {actionLabel}
          </Button>
        )}
      </DialogTrigger>
      {term && action === "swap" ? (
        <TermSwapDialog
          description={
            application
              ? `${application.firstName} ${application.lastName} · ${t("payment.applicationCode", { code: application.code })}`
              : actionLabel
          }
          original={term}
          candidates={candidates}
          nextId={change.nextId}
          preview={change.preview.data}
          hasPreviewError={change.preview.isError}
          isPending={isPending}
          isMissingCapacityConfirmation={change.isMissingCapacityConfirmation}
          isOverCapacityConfirmed={change.isOverCapacityConfirmed}
          errorMessage={change.errorMessage}
          onSelect={change.selectTerm}
          onConfirmCapacity={change.confirmCapacity}
          onClose={change.close}
          onSubmit={change.submit}
        />
      ) : (
        <TermAddDialog
          title={actionLabel}
          application={application}
          restoredTerm={term}
          change={change}
        />
      )}
    </Dialog>
  )
}
