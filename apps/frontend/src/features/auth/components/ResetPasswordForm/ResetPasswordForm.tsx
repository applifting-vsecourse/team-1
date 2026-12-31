import { zodResolver } from "@hookform/resolvers/zod"
import { TriangleAlert } from "lucide-react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { PasswordInput } from "@/components/molecules/PasswordInput"
import { Alert, AlertTitle } from "@/components/ui/alert"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"

import { createResetPasswordSchema } from "@/features/auth/components/ResetPasswordForm/lib/reset-password-schema"
import type { usePasswordReset } from "@/features/auth/hooks/usePasswordReset"
import { isRateLimited } from "@/features/auth/lib/auth-request-error"

type ResetPasswordFormProps = ReturnType<typeof usePasswordReset> & { token: string }

export function ResetPasswordForm({ token, reset, signOut }: ResetPasswordFormProps) {
  const { t } = useTranslation("auth")
  const { t: tErrors } = useTranslation("errors")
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

  return (
    <Form {...form}>
      <form
        noValidate
        className="mt-8 flex flex-col gap-4"
        onSubmit={form.handleSubmit(async ({ password }) => {
          if (reset.isSuccess) return
          try {
            // Sign-in trims passwords. Validate and save the same value it will use.
            await reset.mutateAsync({ token, password: password.trim() })
          } catch {
            return
          }
          form.reset()
        })}
      >
        <FormField
          control={form.control}
          name="password"
          render={({ field, fieldState }) => (
            <FormItem>
              <FormLabel>{t("changePassword.new")}</FormLabel>
              <FormControl>
                <PasswordInput
                  autoComplete="new-password"
                  placeholder={t("passwordReset.passwordPlaceholder")}
                  required
                  disabled={reset.isSuccess}
                  {...field}
                />
              </FormControl>
              {fieldState.invalid ? (
                <FormMessage />
              ) : (
                <FormDescription>{t("passwordReset.minLength")}</FormDescription>
              )}
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="confirmation"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("passwordReset.confirmation")}</FormLabel>
              <FormControl>
                <PasswordInput
                  autoComplete="new-password"
                  placeholder={t("passwordReset.confirmationPlaceholder")}
                  required
                  disabled={reset.isSuccess}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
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
