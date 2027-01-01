import { useEffect, useRef } from "react"
import { useTranslation } from "react-i18next"

import Loading from "@/assets/illustrations/loading.svg?react"
import { Seo } from "@/components/atoms/Seo"
import { AuthLayout } from "@/components/templates/AuthLayout"

import { InvalidPasswordResetToken } from "@/features/auth/api/password-reset"
import { ResetLinkInvalid } from "@/features/auth/components/ResetLinkInvalid"
import { ResetPasswordForm } from "@/features/auth/components/ResetPasswordForm/ResetPasswordForm"
import { usePasswordReset } from "@/features/auth/hooks/usePasswordReset"

// Figma (Design system v2): US-153 / Nové heslo · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27833-8574 (mobile 27833-8681)
// Krátké heslo 27833:8799, 27833:8916 · Neshoda 28025:11223, 28025:11416 · Úspěch 27833:9044, 27833:9174
// Tento odkaz nefunguje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27833-9315 (mobile 27833-9420)
export function ResetPasswordPage({ token }: { token?: string }) {
  const { t } = useTranslation("auth")
  const heading = useRef<HTMLHeadingElement>(null)
  const passwordReset = usePasswordReset()
  const isTokenRejected = passwordReset.reset.error instanceof InvalidPasswordResetToken
  const isInvalid = !token || isTokenRejected
  const title = t(isInvalid ? "magicLink.invalidTitle" : "passwordReset.newTitle")
  useEffect(() => {
    if (isTokenRejected) heading.current?.focus()
  }, [isTokenRejected])

  return (
    <>
      <Seo title={title} />
      <AuthLayout isCentered>
        {isInvalid ? <Loading className="mx-auto mt-6 h-45 w-60 max-w-full" /> : null}
        <h1
          ref={heading}
          tabIndex={-1}
          className="mx-auto max-w-60 text-center text-2xl font-bold md:max-w-none"
        >
          {title}
        </h1>
        {isInvalid ? (
          <ResetLinkInvalid />
        ) : (
          <ResetPasswordForm
            token={token}
            {...passwordReset}
          />
        )}
      </AuthLayout>
    </>
  )
}
