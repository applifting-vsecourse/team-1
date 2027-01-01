import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useEventModules } from "@/lib/event-modules"
import { formatCzk } from "@/lib/money"

import type { Substitute, SubstituteList } from "@/features/event-overview/api/substitutes"
import { BulkActionDialog } from "@/features/event-overview/components/BulkActionDialog/BulkActionDialog"
import { useConfirmSubstitute } from "@/features/event-overview/hooks/useConfirmSubstitute"
import type { SubstituteTaken, SubstituteTerm } from "@/features/event-overview/lib/substitutes"

export function ConfirmSubstituteDialog({
  eventId,
  term,
  list,
  substitute,
  onClose,
  onConfirmed,
  onTaken,
}: {
  eventId: string
  term: SubstituteTerm
  list: SubstituteList
  substitute: Substitute
  onClose: () => void
  onConfirmed: (applicationId: string) => void
  onTaken: (taken: SubstituteTaken) => void
}) {
  const { t } = useTranslation("eventOverview")
  const { kind, name, range, confirm, isPending, error } = useConfirmSubstitute({
    eventId,
    term,
    list,
    substitute,
    onConfirmed,
    onTaken,
  })
  const free = kind === "Female" ? list.freeBeds.FEMALE : list.freeBeds.MALE
  const { payments: hasPayments } = useEventModules(eventId)
  return (
    <BulkActionDialog
      title={t("substitutes.dialogTitle", { name })}
      isBusy={isPending}
      onClose={onClose}
      submit={
        <PendingButton
          isPending={isPending}
          size="lg"
          className="h-12 md:min-w-40"
          onClick={confirm}
        >
          {t("substitutes.dialogSubmit")}
        </PendingButton>
      }
    >
      <p>
        {t(
          `substitutes.dialogBody${free <= 1 ? "Last" : "More"}${hasPayments ? "" : "NoPayment"}`,
          {
            bed: t(`substitutes.bed${kind}`),
            term: range,
            price: formatCzk(substitute.priceCzk),
          },
        )}
      </p>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}
    </BulkActionDialog>
  )
}
