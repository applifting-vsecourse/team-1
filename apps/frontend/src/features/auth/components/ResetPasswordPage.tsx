import { useEffect, useRef } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Link } from "@tanstack/react-router"
import { TriangleAlert } from "lucide-react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import Loading from "@/assets/illustrations/loading.svg?react"
import { PendingButton } from "@/components/atoms/PendingButton"
import { Seo } from "@/components/atoms/Seo"
import { PasswordInput } from "@/components/molecules/PasswordInput"
import { AuthLayout } from "@/components/templates/AuthLayout"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"

import { InvalidPasswordResetToken } from "@/features/auth/api/password-reset"
import { MIN_PASSWORD_LENGTH } from "@/features/auth/components/PasswordRule"
import { usePasswordReset } from "@/features/auth/hooks/usePasswordReset"
import { isRateLimited } from "@/features/auth/lib/auth-request-error"

const MAX_PASSWORD_LENGTH = 128

// Figma (Design system v2): US-153 / Nové heslo · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27833-8574 (mobile 27833-8681)
// Krátké heslo 27833:8799, 27833:8916 · Neshoda 28025:11223, 28025:11416 · Úspěch 27833:9044, 27833:9174
// Tento odkaz nefunguje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27833-9315 (mobile 27833-9420)
export function ResetPasswordPage({ token }: { token?: string }) {
  const { t } = useTranslation("auth")
  const { t: tErrors } = useTranslation("errors")
  const heading = useRef<HTMLHeadingElement>(null)
  const { reset, signOut } = usePasswordReset()
  const form = useForm({
    resolver: zodResolver(
      z
        .object({
          password: z
            .string()
            .refine(
              (password) => password.trim().length >= MIN_PASSWORD_LENGTH,
              t("passwordReset.tooShort"),
            )
            .refine(
              (password) => password.trim().length <= MAX_PASSWORD_LENGTH,
              t("passwordReset.tooLong"),
            ),
          confirmation: z.string(),
        })
        .refine(({ password, confirmation }) => password === confirmation, {
          path: ["confirmation"],
          message: t("passwordReset.mismatch"),
        }),
    ),
    defaultValues: { password: "", confirmation: "" },
  })

  const isTokenRejected = reset.error instanceof InvalidPasswordResetToken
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
          <div className="mx-auto mb-6 flex w-full max-w-60 flex-col gap-4 text-center md:max-w-92">
            <p className="text-muted-foreground">{t("passwordReset.invalidDescription")}</p>
            <Button
              asChild
              size="lg"
            >
              <Link to={ROUTES.organizer.forgotPassword}>{t("magicLink.sendNew")}</Link>
            </Button>
          </div>
        ) : (
          <>
            <p className="text-center">{t("passwordReset.newDescription")}</p>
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
          </>
        )}
      </AuthLayout>
    </>
  )
}
