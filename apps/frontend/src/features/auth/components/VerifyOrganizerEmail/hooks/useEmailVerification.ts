import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useLocation, useNavigate } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { apiErrorCode } from "@/lib/api-client"

import { authSessionQueryOptions } from "@/features/auth/api/authSessionQueryOptions"
import {
  emailVerificationBypassQueryOptions,
  verifyEmailWithoutLink,
} from "@/features/auth/api/emailVerificationBypass"
import { authClient } from "@/features/auth/lib/auth-client"

/** Resending the verification link and, where it is switched on, verifying without it. */
export function useEmailVerification(email: string, error?: string) {
  const { t } = useTranslation("auth")
  const { t: tErrors } = useTranslation("errors")
  const [resentTo, setResentTo] = useState("")
  const [isPending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  // Only environments without working e-mails switch the bypass on (EMAIL_VERIFICATION_BYPASS_ENABLED).
  const { data: isBypassOn } = useQuery(emailVerificationBypassQueryOptions())
  // The one-time token of this registration travels in the history state, never in the URL.
  const bypassToken = useLocation({
    select: (location) => {
      const parsed = z.object({ bypassToken: z.string() }).safeParse(location.state)
      return parsed.success ? parsed.data.bypassToken : null
    },
  })
  // Without a token (it expired, or the screen was opened directly) the password proves ownership.
  const [isTokenRefused, setTokenRefused] = useState(false)
  const [password, setPassword] = useState("")
  const shouldAskPassword = !bypassToken || isTokenRefused
  const canBypass = Boolean(isBypassOn && email)
  const isResent = Boolean(email) && resentTo === email
  const isExpired = Boolean(error) && !isResent

  const resend = async () => {
    if (!email) return
    setPending(true)
    setFailure(null)
    try {
      const callbackURL = `${window.location.origin}${window.location.pathname}?email=${encodeURIComponent(email)}`
      const { error: sendError } = await authClient.sendVerificationEmail({ email, callbackURL })
      if (sendError) {
        setFailure(
          sendError.status === 429 ? tErrors("TOO_MANY_REQUESTS") : t("registration.resendFailed"),
        )
      } else {
        setResentTo(email)
      }
    } catch {
      setFailure(t("registration.resendFailed"))
    } finally {
      setPending(false)
    }
  }

  const verifyWithoutEmail = async () => {
    setPending(true)
    setFailure(null)
    try {
      await verifyEmailWithoutLink(
        bypassToken && !isTokenRefused ? { token: bypassToken } : { email, password },
      )
      // Load the new session now: the guards of the next page would trust a cached "signed out".
      await queryClient.fetchQuery({ ...authSessionQueryOptions(), staleTime: 0 })
      await navigate({ to: ROUTES.organizer.onboarding })
    } catch (bypassError) {
      if (apiErrorCode(bypassError) === "TOO_MANY_REQUESTS") {
        setFailure(tErrors("TOO_MANY_REQUESTS"))
      } else if (apiErrorCode(bypassError) === "EMAIL_VERIFICATION_BYPASS_NOT_ALLOWED") {
        // A refused token is spent or expired: from here on only the password works.
        setFailure(
          t(
            shouldAskPassword
              ? "registration.verifyBypassWrongPassword"
              : "registration.verifyBypassExpired",
          ),
        )
        setTokenRefused(true)
      } else {
        setFailure(t("registration.verifyBypassFailed"))
      }
    } finally {
      setPending(false)
    }
  }

  return {
    isResent,
    isExpired,
    isPending,
    failure,
    canBypass,
    shouldAskPassword,
    password,
    setPassword,
    resend,
    verifyWithoutEmail,
  }
}
