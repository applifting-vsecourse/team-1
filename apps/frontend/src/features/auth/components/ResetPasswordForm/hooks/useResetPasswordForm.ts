import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { createResetPasswordSchema } from "@/features/auth/components/ResetPasswordForm/lib/reset-password-schema"
import type { usePasswordReset } from "@/features/auth/hooks/usePasswordReset"

/** The new password and its confirmation, saved with the token from the e-mail. */
export function useResetPasswordForm(
  token: string,
  reset: ReturnType<typeof usePasswordReset>["reset"],
) {
  const { t } = useTranslation("auth")
  const form = useForm({
    resolver: zodResolver(
      createResetPasswordSchema({
        tooShort: t("passwordReset.tooShort"),
        tooLong: t("passwordReset.tooLong"),
        mismatch: t("passwordReset.mismatch"),
      }),
    ),
    defaultValues: { password: "", confirmation: "" },
  })

  const submit = form.handleSubmit(async ({ password }) => {
    if (reset.isSuccess) return
    try {
      // Sign-in trims passwords. Validate and save the same value it will use.
      await reset.mutateAsync({ token, password: password.trim() })
    } catch {
      return
    }
    form.reset()
  })

  return { form, submit }
}
