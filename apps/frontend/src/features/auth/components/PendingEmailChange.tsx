import type { Ref } from "react"
import { CircleAlert, TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { SettingsRow } from "@/components/molecules/SettingsRows"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

// Figma (Design system v2): #1151 / Nastavení účtu · změna e-mailu · čeká na ověření · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28355-39967 (360 px: 28355-40154)
export function PendingEmailChange({
  currentEmail,
  pendingEmail,
  isResent,
  isPending,
  closeRef,
  errorMessage,
  onClose,
  onResend,
  onEdit,
}: {
  currentEmail: string
  pendingEmail: string
  isResent: boolean
  isPending: boolean
  closeRef: Ref<HTMLButtonElement>
  errorMessage: string | undefined
  onClose: () => void
  onResend: () => void
  onEdit: () => void
}) {
  const { t } = useTranslation("auth")

  return (
    <SettingsRow
      label={t("account.email")}
      value={currentEmail}
      action={
        <Button
          ref={closeRef}
          type="button"
          variant="ghost"
          disabled={isPending}
          onClick={onClose}
        >
          {t("changeEmail.pending.close")}
        </Button>
      }
    >
      <Alert
        role="status"
        className="bg-accent"
      >
        <TriangleAlert />
        <AlertTitle>
          {t(isResent ? "changeEmail.pending.resent" : "changeEmail.pending.title")}
        </AlertTitle>
        <AlertDescription className="wrap-anywhere">
          {t("changeEmail.pending.description", { email: pendingEmail })}
        </AlertDescription>
      </Alert>
      {errorMessage ? (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row">
        <PendingButton
          type="button"
          size="lg"
          variant="outline"
          className="sm:min-w-55"
          isPending={isPending}
          onClick={onResend}
        >
          {t("changeEmail.pending.resend")}
        </PendingButton>
        <Button
          type="button"
          variant="ghost"
          size="lg"
          disabled={isPending}
          onClick={onEdit}
        >
          {t("changeEmail.pending.edit")}
        </Button>
      </div>
    </SettingsRow>
  )
}
