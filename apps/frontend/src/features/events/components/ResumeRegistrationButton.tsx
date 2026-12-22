import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"

import { useRegistrationPause } from "@/features/events/hooks/useRegistrationPause"

export function ResumeRegistrationButton({
  eventId,
  className,
}: {
  eventId: string
  className?: string
}) {
  const { t } = useTranslation("events")
  const mutation = useRegistrationPause(eventId)

  return (
    <PendingButton
      type="button"
      variant="outline"
      size="lg"
      className={className}
      isPending={mutation.isPending}
      onClick={() => mutation.mutate({ isPaused: false })}
    >
      {t("registrationPause.resume")}
    </PendingButton>
  )
}
