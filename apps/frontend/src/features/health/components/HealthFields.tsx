import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { CheckboxRow } from "@/components/molecules/CheckboxRow"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import type { Health } from "@/features/health/api/health"
import { GoMealsButton } from "@/features/health/components/GoMealsButton"
import { HealthFormActions } from "@/features/health/components/HealthFormActions"
import { useHealthForm } from "@/features/health/hooks/useHealthForm"

/** Same limit as the API (`HEALTH_NOTE_MAX_LENGTH`). */
const NOTE_MAX_LENGTH = 2000

export function HealthFields({
  applicationId,
  health,
  onClose,
  onBack,
}: {
  applicationId: string
  health: Health
  onClose: () => Promise<void>
  onBack?: () => void
}) {
  const { t } = useTranslation("health")
  const {
    isStored,
    isClosed,
    canSave,
    isLocked,
    note,
    setNote,
    hasConsent,
    setHasConsent,
    hasNone,
    setHasNone,
    formRef,
    mutation,
    submit,
    startChange,
  } = useHealthForm({ applicationId, health, onClose, isInDialog: Boolean(onBack) })
  const pending = health.pendingRequest
  const noteId = "health-note"

  return (
    <form
      ref={formRef}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      {onBack ? null : (
        <p className="text-sm text-muted-foreground">
          {health.firstName} {health.lastName} · {health.eventName}
        </p>
      )}
      <Alert>
        {onBack ? <TriangleAlert aria-hidden /> : null}
        <AlertTitle>{t("audienceTitle")}</AlertTitle>
        <AlertDescription>{t(onBack ? "audienceOrganization" : "audienceText")}</AlertDescription>
      </Alert>
      {onBack ? null : (
        <GoMealsButton
          applicationId={applicationId}
          isDisabled={mutation.isPending}
        />
      )}
      {/* The task dialog already asked this question in the previous step. */}
      {isStored || onBack ? null : (
        <CheckboxRow
          id="health-none"
          label={t("noRestriction")}
          checked={hasNone}
          disabled={isClosed}
          onCheckedChange={(isChecked) => setHasNone(isChecked === true)}
        />
      )}
      <div className="flex flex-col gap-2">
        {isClosed ? <p className="text-sm text-muted-foreground">{t("closed")}</p> : null}
        <Label htmlFor={noteId}>{t("noteLabel")}</Label>
        <Textarea
          id={noteId}
          className={onBack ? "min-h-28" : "min-h-32"}
          maxLength={NOTE_MAX_LENGTH}
          readOnly={isLocked}
          disabled={hasNone}
          value={isLocked ? (health.note ?? "") : note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>
      <CheckboxRow
        id="health-consent"
        label={t("consent")}
        checked={hasConsent}
        disabled={isLocked || hasNone}
        onCheckedChange={(isChecked) => setHasConsent(isChecked === true)}
      />
      {isStored && pending ? (
        <Alert>
          <AlertTitle>{t("pendingTitle")}</AlertTitle>
          <AlertDescription>{t("pendingText")}</AlertDescription>
        </Alert>
      ) : null}
      {mutation.error ? (
        <Alert variant="destructive">
          <AlertDescription>{mutation.error.message}</AlertDescription>
        </Alert>
      ) : null}
      {!hasConsent && !isLocked && !hasNone && (
        <p className="text-sm text-muted-foreground">{t("consentHint")}</p>
      )}
      <HealthFormActions
        isStored={isStored}
        isClosed={isClosed}
        isLocked={isLocked}
        canSave={canSave}
        isPending={mutation.isPending}
        hasPendingRequest={pending !== null}
        onRequestChange={startChange}
        onClose={onClose}
        onBack={onBack}
      />
    </form>
  )
}
