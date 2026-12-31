import { AlertTriangle } from "lucide-react"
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
import { formatDateRange } from "@/lib/date"
import { cn } from "@/lib/utils"

import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import { useTermStatusChange } from "@/features/event-overview/components/TermStatusChange/hooks/useTermStatusChange"
import { TermStatusCapacity } from "@/features/event-overview/components/TermStatusChange/TermStatusCapacity"
import { TermStatusImpact } from "@/features/event-overview/components/TermStatusChange/TermStatusImpact"
import { TermStatusSelect } from "@/features/event-overview/components/TermStatusChange/TermStatusSelect"

export function TermStatusChange({
  applicationId,
  term,
  hasPayments = true,
  onClose,
}: {
  applicationId: string
  term: TermStatusDetail
  /** The event has the Platby module; without it a confirmation is just „Potvrzená“. */
  hasPayments?: boolean
  onClose: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const { to, isOverCapacity, isOverCapacityConfirmed, isPending, hasError, ...change } =
    useTermStatusChange({ applicationId, term, onClose })
  const title = isPending
    ? "savingTitle"
    : hasError
      ? "saveErrorTitle"
      : term.status === "WAITLISTED"
        ? "waitlistedTitle"
        : "changeTitle"
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        showCloseButton={!isPending}
        className={cn(
          "max-h-[calc(100dvh-2rem)] gap-6 overflow-y-auto p-6 sm:max-w-150",
          term.status === "WAITLISTED"
            ? "max-sm:top-auto max-sm:bottom-4 max-sm:translate-y-0"
            : "max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-h-dvh max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:content-start",
        )}
        onEscapeKeyDown={(event) => {
          if (isPending) event.preventDefault()
        }}
        onPointerDownOutside={(event) => {
          if (isPending) event.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle className="text-2xl tracking-tight">{t(`termStatus.${title}`)}</DialogTitle>
          <DialogDescription>
            {formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })}
          </DialogDescription>
        </DialogHeader>
        {hasError ? (
          <Alert variant="destructive">
            <AlertTriangle aria-hidden />
            <AlertTitle>{t("termStatus.saveError")}</AlertTitle>
            <AlertDescription>{t("termStatus.saveErrorDescription")}</AlertDescription>
          </Alert>
        ) : null}
        <TermStatusSelect
          statuses={change.allowed}
          value={to}
          hasDebt={term.confirmationDueCzk > 0}
          hasPayments={hasPayments}
          isPending={isPending}
          onChange={change.select}
        />
        {isOverCapacity ? (
          <TermStatusCapacity
            term={term}
            isConfirmed={isOverCapacityConfirmed}
            isPending={isPending}
            onConfirm={change.setIsOverCapacityConfirmed}
          />
        ) : !isPending && !hasError ? (
          <TermStatusImpact
            term={term}
            to={to}
          />
        ) : null}
        <DialogFooter className="gap-4">
          {!isPending ? (
            <Button
              variant="ghost"
              size="lg"
              className="h-12 sm:flex-1"
              onClick={onClose}
            >
              {t("termStatus.cancel")}
            </Button>
          ) : null}
          <PendingButton
            isPending={isPending}
            size="lg"
            className="h-12 sm:flex-1"
            variant={to === "CANCELLED" ? "destructive" : "default"}
            disabled={isOverCapacity && !isOverCapacityConfirmed}
            onClick={change.submit}
          >
            {t(
              isPending
                ? "termStatus.saving"
                : hasError
                  ? "termStatus.retry"
                  : to === "CANCELLED"
                    ? "termStatus.cancelSubmit"
                    : "termStatus.save",
            )}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
