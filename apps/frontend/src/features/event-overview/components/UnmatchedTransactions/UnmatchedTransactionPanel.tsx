import { Search } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import type { OnAssigned, UnmatchedTransaction } from "@/features/event-overview/api/bankStatements"
import { AfterAssignment } from "@/features/event-overview/components/UnmatchedTransactions/AfterAssignment"
import { useTransactionAssignment } from "@/features/event-overview/components/UnmatchedTransactions/hooks/useTransactionAssignment"
import { TransactionCandidates } from "@/features/event-overview/components/UnmatchedTransactions/TransactionCandidates"

/**
 * The row of an unmatched transaction opened for the manual match: search an application,
 * choose one of its terms, see what the payment does, assign it.
 */
// Figma (Design system): Návrh #562 varianta A · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27229-7536 (360 px: 27229-8929)
export function UnmatchedTransactionPanel({
  eventId,
  transaction,
  onAssigned,
  onClose,
}: {
  eventId: string
  transaction: UnmatchedTransaction
  onAssigned?: OnAssigned
  onClose: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const assignment = useTransactionAssignment({ eventId, transaction, onAssigned, onClose })
  const { text, candidates, found, after, isOutdated, isPending } = assignment
  const searchId = `assign-search-${transaction.id}`
  return (
    <form
      className="flex max-w-lg flex-col gap-4 md:ml-[calc(25%)]"
      onSubmit={(event) => {
        event.preventDefault()
        assignment.submit()
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor={searchId}>{t("bankStatement.unmatchedList.searchLabel")}</Label>
        <div className="relative">
          <Search
            aria-hidden
            className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id={searchId}
            className="h-control pl-10"
            value={text}
            placeholder={t("bankStatement.unmatchedList.searchPlaceholder")}
            onChange={(event) => assignment.changeText(event.target.value)}
            autoComplete="off"
          />
        </div>
      </div>
      {text.trim() === "" ? null : !assignment.isSettled || candidates.isPending ? (
        <LoadingState />
      ) : candidates.error ? (
        <ErrorState
          title={t("bankStatement.unmatchedList.searchError")}
          error={candidates.error}
          onRetry={() => void candidates.refetch()}
        />
      ) : isOutdated ? (
        <ErrorState
          title={t("bankStatement.unmatchedList.previewOutdated")}
          error={new Error(t("bankStatement.unmatchedList.previewOutdatedHint"))}
          onRetry={assignment.reload}
        />
      ) : found.length === 0 ? (
        <p className="text-muted-foreground">{t("bankStatement.unmatchedList.noResults")}</p>
      ) : (
        <TransactionCandidates
          transactionId={transaction.id}
          candidates={found}
          selected={assignment.selected}
          onSelect={assignment.choose}
        />
      )}
      {after ? <AfterAssignment after={after} /> : null}
      {assignment.isChoiceMissing ? (
        <Alert variant="destructive">
          <AlertDescription>{t("termChange.pick")}</AlertDescription>
        </Alert>
      ) : null}
      {assignment.error ? (
        <Alert variant="destructive">
          <AlertDescription>{assignment.error.message}</AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={isPending}
          onClick={onClose}
        >
          {t("bankStatement.unmatchedList.cancel")}
        </Button>
        <PendingButton
          type="submit"
          size="lg"
          isPending={isPending}
          disabled={candidates.isError || isOutdated}
        >
          {t("bankStatement.unmatchedList.submit")}
        </PendingButton>
      </div>
    </form>
  )
}
