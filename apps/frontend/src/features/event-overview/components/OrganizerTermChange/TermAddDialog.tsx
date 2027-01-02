import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import {
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { termLine } from "@/lib/term-label"

import type { PaymentApplication } from "@/features/event-overview/api/payments"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import type { TermChange } from "@/features/event-overview/components/OrganizerTermChange/hooks/useTermChange"
import { TermAddCapacity } from "@/features/event-overview/components/OrganizerTermChange/TermAddCapacity"
import { TermAddImpact } from "@/features/event-overview/components/OrganizerTermChange/TermAddImpact"
import { TermAddSelect } from "@/features/event-overview/components/OrganizerTermChange/TermAddSelect"

/** Adding a new term or restoring a cancelled one; a full term asks for the consent in place. */
// Figma (Design system v2): #869 Přidat termín a obnovit zrušený · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28030-26709
export function TermAddDialog({
  title,
  application,
  restoredTerm,
  change,
}: {
  title: string
  application: Pick<PaymentApplication, "firstName" | "lastName"> | undefined
  /** The cancelled term to restore, or null to choose a new one. */
  restoredTerm: TermStatusDetail | null
  change: TermChange
}) {
  const { t } = useTranslation("eventOverview")
  const { preview, added, isPending } = change
  return (
    <DialogContent
      className="sm:max-w-130 [&>[data-slot=dialog-close]]:top-6 [&>[data-slot=dialog-close]]:text-muted-foreground"
      closeButtonDisabled={isPending}
      {...(restoredTerm ? null : { "aria-describedby": undefined })}
    >
      <DialogHeader className="min-h-control justify-center">
        <DialogTitle>{title}</DialogTitle>
      </DialogHeader>
      {restoredTerm ? (
        <DialogDescription className="flex flex-col gap-1">
          {application ? (
            <span className="font-semibold">
              {application.firstName} {application.lastName}
            </span>
          ) : null}
          <span className="text-sm text-muted-foreground">{termLine(restoredTerm)}</span>
        </DialogDescription>
      ) : null}
      {!restoredTerm ? (
        <TermAddSelect
          candidates={change.candidates}
          value={change.nextId}
          isPending={isPending}
          onSelect={change.selectTerm}
        />
      ) : null}
      {preview.error ? (
        <p
          role="alert"
          className="text-sm text-field-error"
        >
          {t("termChange.impact.errorTitle")}
        </p>
      ) : null}
      {preview.data && added ? (
        <TermAddImpact
          added={added}
          gender={preview.data.gender}
        />
      ) : null}
      {change.shouldConfirmCapacity && added ? (
        <TermAddCapacity
          added={added}
          errorText={
            change.isMissingCapacityConfirmation
              ? t(`termChange.${restoredTerm ? "restore" : "add"}.capacityError`)
              : null
          }
          isConfirmed={change.isOverCapacityConfirmed}
          isPending={isPending}
          onConfirm={change.confirmCapacity}
        />
      ) : null}
      {change.errorMessage !== null ? (
        <p
          role="alert"
          className="text-sm text-destructive"
        >
          {change.errorMessage}
        </p>
      ) : null}
      <DialogFooter className="[&>button[data-size=lg]]:min-h-12">
        <Button
          variant="outline"
          size="lg"
          disabled={isPending}
          onClick={change.close}
        >
          {t("termChange.cancel")}
        </Button>
        <PendingButton
          isPending={isPending}
          size="lg"
          disabled={!added || preview.isError}
          onClick={change.submit}
        >
          {title}
        </PendingButton>
      </DialogFooter>
    </DialogContent>
  )
}
