import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { useApplicationDecision } from "@/features/event-overview/components/ApplicationDecisionDialog/hooks/useApplicationDecision"
import {
  APPLICATION_DECISION_COPY,
  type ApplicationDecisionDialogProps,
  type DecisionTerm,
} from "@/features/event-overview/lib/application-decision"

import { ApplicationDecisionTerm } from "./ApplicationDecisionTerm"

export function ApplicationDecisionForm({
  title,
  initialTerms,
  application,
  eventId,
  hasPayments,
  status,
  onClose,
}: ApplicationDecisionDialogProps & { title: string; initialTerms: DecisionTerm[] }) {
  const { t } = useTranslation("eventOverview")
  const {
    terms,
    isChoice,
    selected,
    approved,
    isConfirm,
    needsConsent,
    canSubmit,
    mutation,
    toggleTerm,
    toggleConsent,
  } = useApplicationDecision({ application, eventId, status, onClose }, initialTerms)

  const hasTerms = terms.length > 0
  const description =
    status === "WAITLISTED"
      ? "waitlistDescription"
      : isChoice
        ? "rejectSeveralDescription"
        : "rejectOneDescription"

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !mutation.isPending) onClose()
      }}
    >
      <DialogContent
        // The confirmation has no description; Radix warns unless told so.
        {...(hasTerms && status === "CONFIRMED" && { "aria-describedby": undefined })}
        closeButtonDisabled={mutation.isPending}
        className="max-sm:top-auto max-sm:bottom-4 max-sm:translate-y-0 sm:max-w-160"
        onPointerDownOutside={(event) => {
          if (mutation.isPending) event.preventDefault()
        }}
        onEscapeKeyDown={(event) => {
          if (mutation.isPending) event.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {terms.map((term) => (
          <ApplicationDecisionTerm
            key={term.termId}
            term={term}
            hasPayments={hasPayments}
            isConfirm={isConfirm}
            isChoice={isChoice}
            isChecked={selected.has(term.termId)}
            isConsentNeeded={needsConsent(term)}
            isApproved={approved.has(term.termId)}
            isPending={mutation.isPending}
            onToggle={(isChecked) => toggleTerm(term.termId, isChecked)}
            onConsentChange={(isChecked) => toggleConsent(term.termId, isChecked)}
          />
        ))}
        {hasTerms ? (
          status !== "CONFIRMED" && (
            <DialogDescription>{t(`applicationDecision.${description}`)}</DialogDescription>
          )
        ) : (
          <Alert variant="destructive">
            <DialogDescription asChild>
              <AlertDescription>
                {mutation.error && <p>{mutation.error.message}</p>}
                <p>{t("applicationDecision.noTerms")}</p>
              </AlertDescription>
            </DialogDescription>
          </Alert>
        )}
        {hasTerms && mutation.error && (
          <Alert variant="destructive">
            <AlertDescription>{mutation.error.message}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button
            variant="outline"
            size="lg"
            disabled={mutation.isPending}
            onClick={onClose}
          >
            {t("termStatus.dialog.back")}
          </Button>
          {hasTerms && (
            <PendingButton
              size="lg"
              isPending={mutation.isPending}
              disabled={!canSubmit}
              onClick={() => mutation.mutate()}
            >
              {t(`applicationDecision.${APPLICATION_DECISION_COPY[status].submit}`)}
            </PendingButton>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
