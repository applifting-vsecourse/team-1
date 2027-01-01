import { useNavigate } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { useConnectionFeedback } from "@/hooks/useConnectionFeedback"
import { apiErrorCode } from "@/lib/api-client"

import type { PublicEvent } from "@/features/application-form/api/publicEvent"
import { ApplicationForm } from "@/features/application-form/components/ApplicationForm/ApplicationForm"
import { submissionConflict } from "@/features/application-form/components/ApplicationFormContainer/lib/duplicate-selection"
import { useSubmitApplication } from "@/features/application-form/hooks/useSubmitApplication"
import { clearApplicationDraft } from "@/features/application-form/lib/application-draft"

export function ApplicationFormForLink({ token, event }: { token: string; event: PublicEvent }) {
  useConnectionFeedback()
  const navigate = useNavigate()
  const submit = useSubmitApplication(token)
  const errorCode = apiErrorCode(submit.error)

  return (
    <ApplicationForm
      event={event}
      draftKey={token}
      isDone={submit.isSuccess}
      errorMessage={submit.error?.message}
      isRateLimited={errorCode === "TOO_MANY_REQUESTS"}
      isRegistrationPausedError={errorCode === "REGISTRATION_PAUSED"}
      onReview={() => submit.reset()}
      onSubmit={async (values) => {
        let accessToken: string
        try {
          const result = await submit.mutateAsync(values)
          accessToken = result.accessToken
        } catch (error) {
          return submissionConflict(error)
        }
        // Navigation can unmount the form before its success effect runs.
        clearApplicationDraft(token)
        await navigate({ to: ROUTES.applicationConfirmation, params: { accessToken } })
      }}
    />
  )
}
