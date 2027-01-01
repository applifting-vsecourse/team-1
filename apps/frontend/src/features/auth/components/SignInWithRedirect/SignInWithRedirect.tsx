import { useState } from "react"
import { useNavigate } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import type { AccountType } from "@/features/auth/api/authSessionQueryOptions"
import { useSignIn } from "@/features/auth/components/SignInWithRedirect/hooks/useSignIn"
import { SignInForm } from "@/features/auth/components/SignInWithRedirect/SignInForm"
import { accountHome } from "@/features/auth/lib/account-home"
import { isRateLimited } from "@/features/auth/lib/auth-request-error"
import { decodeRedirectUri } from "@/features/auth/lib/redirect"

type SignInWithRedirectProps = {
  /** Encoded `from` search param set by `requireSession`. */
  from?: string
  /** Who may sign in here; the other account type is refused like a wrong password. */
  accountType: AccountType | AccountType[]
  /** Area home used when there is no `from`. */
  fallback: string
  defaultEmail?: string
  /** „Nemáte heslo?“: switch the card to the sign-in link (participants). */
  onRequestLink?: (email: string) => void
}

const isAdminPath = (path: string) => path === "/admin" || path.startsWith("/admin/")

export function SignInWithRedirect({
  from,
  accountType,
  fallback,
  defaultEmail,
  onRequestLink,
}: SignInWithRedirectProps) {
  const { t } = useTranslation("auth")
  const { t: tErrors } = useTranslation("errors")
  const navigate = useNavigate()
  const signIn = useSignIn(accountType)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handleSubmit = async (values: { email: string; password: string }) => {
    setErrorMessage(null)
    try {
      const user = await signIn.mutateAsync(values)
      // The platform administrator signs in on the organizer page too, but has a home of their own.
      const isAdmin = user.accountType === "ADMIN"
      const home = isAdmin ? accountHome(user) : fallback
      const target = from ? decodeRedirectUri(from) : home
      // An administrator sent here from an organizer page would only meet a 403 after signing in.
      await navigate({ to: isAdmin && !isAdminPath(target) ? home : target })
    } catch (error) {
      // One generic message for any failure — never reveal whether the e-mail exists.
      // Only the rate limit says to wait instead: retrying would fail again.
      setErrorMessage(
        isRateLimited(error) ? tErrors("TOO_MANY_REQUESTS") : t("form.errors.invalidCredentials"),
      )
    }
  }

  return (
    <SignInForm
      defaultEmail={defaultEmail}
      onRequestLink={onRequestLink}
      hasPasswordRecovery={[accountType].flat().includes("ORGANIZER")}
      isLoading={signIn.isPending}
      errorMessage={errorMessage}
      onSubmit={handleSubmit}
    />
  )
}
