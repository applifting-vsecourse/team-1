import { X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { formatCzk } from "@/lib/money"
import { termLine } from "@/lib/term-label"

import type { AutomaticReminderPreview } from "@/features/events/api/paymentReminder"

export function ConfirmAutomaticDialog({
  preview,
  isPending,
  onCancel,
  onConfirm,
}: {
  preview: AutomaticReminderPreview
  isPending: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const { t } = useTranslation("events")
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onCancel()
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] gap-6 overflow-y-auto p-6 sm:max-w-160"
      >
        <DialogHeader className="flex-row items-start gap-4 text-left">
          <DialogTitle className="flex-1 text-2xl tracking-tight">
            {t("paymentReminder.dialogTitle")}
          </DialogTitle>
          <Button
            variant="ghost"
            size="icon"
            className="size-control shrink-0"
            aria-label={t("paymentReminder.close")}
            disabled={isPending}
            onClick={() => onCancel()}
          >
            <X aria-hidden="true" />
          </Button>
        </DialogHeader>
        <p className="rounded-md bg-status-success-bg px-4 py-3 text-sm">
          {t("paymentReminder.dialogSummary", {
            count: preview.applications,
            debt: formatCzk(preview.rows.reduce((sum, row) => sum + row.owedCzk, 0)),
          })}
        </p>
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">{t("paymentReminder.recipients")}</p>
          <ul className="flex max-h-60 flex-col overflow-y-auto">
            {preview.rows.map((row) => (
              <li
                key={row.applicationTermId}
                className="flex items-center justify-between gap-4 border-b border-border py-2 last:border-b-0"
              >
                <span>
                  {row.firstName} {row.lastName}
                  <span className="block text-sm text-muted-foreground">
                    {termLine({
                      name: row.termName,
                      startsOn: row.startsOn,
                      endsOn: row.endsOn,
                    })}
                  </span>
                </span>
                <span className="tabular-nums">{formatCzk(row.owedCzk)}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-muted-foreground">{t("paymentReminder.dialogNote")}</p>
        <DialogFooter>
          <Button
            variant="outline"
            size="lg"
            disabled={isPending}
            onClick={() => onCancel()}
          >
            {t("paymentReminder.cancel")}
          </Button>
          <PendingButton
            isPending={isPending}
            size="lg"
            className="h-12 md:min-w-40"
            onClick={() => onConfirm()}
          >
            {t("paymentReminder.confirm")}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
