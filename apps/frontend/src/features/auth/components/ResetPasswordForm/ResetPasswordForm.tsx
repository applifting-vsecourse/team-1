import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Form } from "@/components/ui/form"

import { useResetPasswordForm } from "@/features/auth/components/ResetPasswordForm/hooks/useResetPasswordForm"
import { ResetPasswordAlerts } from "@/features/auth/components/ResetPasswordForm/ResetPasswordAlerts"
import { ResetPasswordFields } from "@/features/auth/components/ResetPasswordForm/ResetPasswordFields"
import type { usePasswordReset } from "@/features/auth/hooks/usePasswordReset"

type ResetPasswordFormProps = ReturnType<typeof usePasswordReset> & { token: string }

export function ResetPasswordForm({ token, reset, signOut }: ResetPasswordFormProps) {
  const { t } = useTranslation("auth")
  const { form, submit } = useResetPasswordForm(token, reset)

  return (
    <Form {...form}>
      <form
        noValidate
        className="mt-8 flex flex-col gap-4"
        onSubmit={submit}
      >
        <ResetPasswordFields
          control={form.control}
          isDisabled={reset.isSuccess}
        />
        <ResetPasswordAlerts
          reset={reset}
          signOut={signOut}
        />
        {reset.isSuccess ? (
          <PendingButton
            type="button"
            size="lg"
            isPending={signOut.isPending}
            onClick={() => signOut.mutate()}
          >
            {t("menu.signOut")}
          </PendingButton>
        ) : (
          <PendingButton
            type="submit"
            size="lg"
            isPending={reset.isPending}
          >
            {t("passwordReset.resetSubmit")}
          </PendingButton>
        )}
      </form>
    </Form>
  )
}
