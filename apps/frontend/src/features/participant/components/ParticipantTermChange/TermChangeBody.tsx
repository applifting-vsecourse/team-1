import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Alert, AlertDescription } from "@/components/ui/alert"

import type { MyApplication } from "@/features/participant/api/applications"
import { CancelScopeField } from "@/features/participant/components/ParticipantTermChange/CancelScopeField"
import type { useTermChoice } from "@/features/participant/components/ParticipantTermChange/hooks/useTermChoice"
import { ImpactSummary } from "@/features/participant/components/ParticipantTermChange/ImpactSummary"
import { ImpactWarningAlert } from "@/features/participant/components/ParticipantTermChange/ImpactWarningAlert"
import {
  impactWarning,
  type ChangeMode,
} from "@/features/participant/components/ParticipantTermChange/lib/change-impact"
import { ReplaceTermFields } from "@/features/participant/components/ParticipantTermChange/ReplaceTermFields"

/** The choice of terms and what it means, once the options are loaded. */
export function TermChangeBody({
  application,
  mode,
  choice,
  isPending,
  saveError,
}: {
  application: MyApplication
  mode: ChangeMode
  choice: ReturnType<typeof useTermChoice>
  isPending: boolean
  saveError: Error | null
}) {
  const { t } = useTranslation("participant")
  const { options, isImmediate, selection } = choice
  const { canSubmit, hasRemovedBed, hasPaid } = selection

  if (options.isPending) return <LoadingState />
  if (options.isError) {
    return (
      <ErrorState
        title={t("change.loadError")}
        error={options.error}
        onRetry={() => void options.refetch()}
      />
    )
  }

  const warning = canSubmit ? impactWarning({ mode, isImmediate, hasRemovedBed, hasPaid }) : null
  const warningBlock = warning ? <ImpactWarningAlert warning={warning} /> : null

  return (
    <>
      {!isImmediate ? warningBlock : null}
      {mode === "change" ? (
        <ReplaceTermFields
          replaceable={selection.replaceable}
          available={selection.available}
          source={selection.source}
          target={selection.target}
          isDisabled={isPending}
          onSourceChange={choice.setSourceId}
          onTargetChange={choice.setTargetId}
        />
      ) : (
        <CancelScopeField
          value={choice.cancelId}
          active={selection.active}
          isDisabled={isPending}
          onChange={choice.setCancelId}
        />
      )}
      {mode === "change" && canSubmit && isImmediate && selection.target?.statusAfterChange ? (
        <p>{t(`change.outcome.${selection.target.statusAfterChange}`)}</p>
      ) : null}
      {canSubmit && (mode === "cancel" || application.modules.payments) ? (
        <ImpactSummary
          mode={mode}
          isImmediate={isImmediate}
          hasPayments={application.modules.payments}
          applicationTerms={application.terms}
          removed={selection.removed}
          target={selection.target}
        />
      ) : null}
      {isImmediate ? warningBlock : null}
      {saveError ? (
        <Alert variant="destructive">
          <AlertDescription>{saveError.message}</AlertDescription>
        </Alert>
      ) : null}
    </>
  )
}
