import { useEffect, useRef } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { TriangleAlert } from "lucide-react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import Empty from "@/assets/illustrations/empty.svg?react"
import { PendingButton } from "@/components/atoms/PendingButton"
import { Seo } from "@/components/atoms/Seo"
import { AuthLayout } from "@/components/templates/AuthLayout"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"

import { requestPasswordReset } from "@/features/auth/api/password-reset"
import { isRateLimited } from "@/features/auth/lib/auth-request-error"

// Figma (Design system v2): US-153 / Žádost o obnovu hesla · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27833-8132 (mobile 27833-8239)
// Odesláno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27833-8357 (mobile 27833-8461)
export function RequestPasswordReset({ initialEmail = "" }: { initialEmail?: string }) {
  const { t } = useTranslation("auth")
  const { t: tErrors } = useTranslation("errors")
  const heading = useRef<HTMLHeadingElement>(null)
  const request = useMutation({ mutationFn: requestPasswordReset })
  const form = useForm({
    resolver: zodResolver(
      z.object({
        email: z
          .string()
          .trim()
          .min(1, t("form.errors.emailRequired"))
          .email(t("form.errors.emailInvalid")),
      }),
    ),
    defaultValues: { email: initialEmail },
  })

  const isSent = request.isSuccess
  const title = t(isSent ? "passwordReset.sentTitle" : "passwordReset.requestTitle")
  useEffect(() => {
    if (isSent) heading.current?.focus()
  }, [isSent])

  return (
    <>
      <Seo title={title} />
      <AuthLayout isCentered>
        {isSent ? <Empty className="mx-auto mt-6 h-45 w-60 max-w-full" /> : null}
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-center text-2xl font-bold"
        >
          {title}
        </h1>
        {isSent ? (
          <div className="mx-auto mb-6 flex w-full max-w-60 flex-col gap-4 text-center md:max-w-92">
            <p className="text-muted-foreground">{t("passwordReset.sentDescription")}</p>
            <Button
              asChild
              size="lg"
              variant="outline"
            >
              <Link to={ROUTES.organizer.login}>{t("linkSent.back")}</Link>
            </Button>
          </div>
        ) : (
          <>
            <p className="text-center">{t("passwordReset.requestDescription")}</p>
            <Form {...form}>
              <form
                noValidate
                className="mt-8 flex flex-col gap-4"
                onSubmit={form.handleSubmit(async ({ email }) => {
                  await request.mutateAsync(email).catch(() => undefined)
                })}
              >
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("form.email")}</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          autoComplete="email"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {request.isError ? (
                  <Alert variant="destructive">
                    <TriangleAlert aria-hidden />
                    <AlertTitle>
                      {isRateLimited(request.error)
                        ? tErrors("TOO_MANY_REQUESTS")
                        : t("passwordReset.requestFailed")}
                    </AlertTitle>
                  </Alert>
                ) : null}
                <PendingButton
                  type="submit"
                  size="lg"
                  isPending={request.isPending}
                >
                  {t("passwordReset.requestSubmit")}
                </PendingButton>
              </form>
            </Form>
            <Button
              asChild
              variant="ghost"
            >
              <Link to={ROUTES.organizer.login}>{t("linkSent.back")}</Link>
            </Button>
          </>
        )}
      </AuthLayout>
    </>
  )
}
