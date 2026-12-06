import { useQuery } from "@tanstack/react-query"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import {
  CANCELLATION_TERMS_MAX_LENGTH,
  eventQueryOptions,
  type OrganizerEvent,
} from "@/features/events/api/events"
import { useCancellationTermsForm } from "@/features/events/hooks/useCancellationTermsForm"

export function CancellationTermsPage({ eventId }: { eventId: string }) {
  const { t } = useTranslation("events")
  const { data: event, isPending, error, refetch } = useQuery(eventQueryOptions(eventId))

  if (isPending) return <LoadingState />
  if (error) {
    return (
      <ErrorState
        title={t("overview.errorTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  return (
    <CancellationTermsForm
      key={event.id}
      event={event}
    />
  )
}

function CancellationTermsForm({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation("events")
  const {
    text,
    length,
    validationMessage,
    isPending,
    saveError,
    mayDiscard,
    updateText,
    discard,
    submit,
  } = useCancellationTermsForm(event)

  return (
    <form
      noValidate
      className="flex min-w-0 flex-col gap-6"
      onSubmit={submit}
    >
      <SectionHeader title={t("cancellationTerms.title")} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="cancellation-terms">{t("cancellationTerms.label")}</Label>
        <Textarea
          id="cancellation-terms"
          className="field-sizing-fixed"
          rows={8}
          value={text}
          disabled={isPending}
          onChange={(e) => updateText(e.target.value)}
          aria-invalid={Boolean(validationMessage) || undefined}
          aria-describedby={
            validationMessage ? "cancellation-terms-error" : "cancellation-terms-count"
          }
        />
        <p
          id="cancellation-terms-count"
          className="text-sm text-muted-foreground tabular-nums"
        >
          {t("cancellationTerms.characterCount", {
            count: length,
            max: CANCELLATION_TERMS_MAX_LENGTH,
          })}
        </p>
        {validationMessage ? (
          <p
            id="cancellation-terms-error"
            className="text-sm text-destructive"
          >
            {validationMessage}
          </p>
        ) : null}
      </div>
      <Alert className="bg-accent">
        <TriangleAlert aria-hidden="true" />
        <AlertTitle>{t("cancellationTerms.alertTitle")}</AlertTitle>
        <AlertDescription>{t("cancellationTerms.alertDescription")}</AlertDescription>
      </Alert>
      {saveError ? (
        <ErrorState
          title={t("cancellationTerms.saveFailed")}
          error={saveError}
        />
      ) : null}
      <div className="grid grid-cols-2 gap-3 sm:flex sm:justify-end">
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="h-auto min-h-control whitespace-normal"
          disabled={!mayDiscard}
          onClick={discard}
        >
          {t("cancellationTerms.discard")}
        </Button>
        <PendingButton
          isPending={isPending}
          type="submit"
          size="lg"
          className="h-auto min-h-control whitespace-normal"
        >
          {t("cancellationTerms.save")}
        </PendingButton>
      </div>
    </form>
  )
}
