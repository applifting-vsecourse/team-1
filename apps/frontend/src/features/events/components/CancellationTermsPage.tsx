import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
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
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import {
  CANCELLATION_TERMS_MAX_LENGTH,
  eventQueryOptions,
  setCancellationTerms,
  type OrganizerEvent,
} from "@/features/events/api/events"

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
  const queryClient = useQueryClient()
  const [text, setText] = useState(event.cancellationTerms ?? "")
  const [hasAttempted, setHasAttempted] = useState(false)
  const normalized = text.trim()
  const isTooLong = normalized.length > CANCELLATION_TERMS_MAX_LENGTH
  const validationMessage = isTooLong
    ? t("cancellationTerms.tooLong", { max: CANCELLATION_TERMS_MAX_LENGTH })
    : hasAttempted && !normalized
      ? t("cancellationTerms.required")
      : null
  const detailKey = eventKeys.detail(event.id)
  const mutation = useMutation({
    mutationFn: (terms: string) => setCancellationTerms(event.id, terms),
    onSuccess: async (saved) => {
      queryClient.setQueryData(detailKey, saved)
      setText(saved.cancellationTerms ?? "")
      setHasAttempted(false)
      await queryClient.invalidateQueries({ queryKey: eventKeys.all() })
      notify.success(t("cancellationTerms.saved"))
    },
  })

  const submit = (submission: FormEvent) => {
    submission.preventDefault()
    setHasAttempted(true)
    if (!normalized || isTooLong || mutation.isPending) return
    mutation.mutate(normalized)
  }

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
          disabled={mutation.isPending}
          onChange={(e) => {
            setText(e.target.value)
            if (mutation.isError) mutation.reset()
          }}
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
            count: normalized.length,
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
      {mutation.isError ? (
        <ErrorState
          title={t("cancellationTerms.saveFailed")}
          error={mutation.error}
        />
      ) : null}
      <div className="grid grid-cols-2 gap-3 sm:flex sm:justify-end">
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="h-auto min-h-control whitespace-normal"
          disabled={text === (event.cancellationTerms ?? "") || mutation.isPending}
          onClick={() => {
            setText(event.cancellationTerms ?? "")
            setHasAttempted(false)
            mutation.reset()
          }}
        >
          {t("cancellationTerms.discard")}
        </Button>
        <PendingButton
          isPending={mutation.isPending}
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
