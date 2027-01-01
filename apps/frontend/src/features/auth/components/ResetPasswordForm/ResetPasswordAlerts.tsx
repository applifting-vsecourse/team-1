import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertTitle } from "@/components/ui/alert"

import type { usePasswordReset } from "@/features/auth/hooks/usePasswordReset"
import { isRateLimited } from "@/features/auth/lib/auth-request-error"

/** Why the password was not saved or the sign-out after it failed. */
export function ResetPasswordAlerts({ reset, signOut }: ReturnType<typeof usePasswordReset>) {
  const { t } = useTranslation("auth")
  const { t: tErrors } = useTranslation("errors")

  return (
    <>
      {reset.isError ? (
        <Alert variant="destructive">
          <TriangleAlert aria-hidden />
          <AlertTitle>
            {isRateLimited(reset.error)
              ? tErrors("TOO_MANY_REQUESTS")
              : t("setPassword.errors.failed")}
          </AlertTitle>
        </Alert>
      ) : null}
      {signOut.isError ? (
        <Alert variant="destructive">
          <TriangleAlert aria-hidden />
          <AlertTitle>{t("menu.signOutFailedTitle")}</AlertTitle>
        </Alert>
      ) : null}
    </>
  )
}
