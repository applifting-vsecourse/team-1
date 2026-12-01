import { createFileRoute, Link, redirect } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { Seo } from "@/components/atoms/Seo"
import { AuthLayout } from "@/components/templates/AuthLayout"
import { Button } from "@/components/ui/button"

import { authSessionQueryOptions } from "@/features/auth/api/authSessionQueryOptions"
import { SignInWithRedirect } from "@/features/auth/components/SignInWithRedirect"
import { accountHome } from "@/features/auth/lib/account-home"

const searchSchema = z.object({
  from: z.string().optional(),
})

export const Route = createFileRoute("/organizer/login")({
  validateSearch: searchSchema,
  loader: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(authSessionQueryOptions())
    if (!session) return
    throw redirect({ to: accountHome(session.user) })
  },
  component: OrganizerLoginPage,
})

// US-02 (S01, S13) sign-in; US-69 adds public organizer registration.
// Figma (Design system v2): Přihlášení organizátora · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27462-8620 (mobile 27462-8692)
// Figma (Design system v2): US-153 / Zapomenuté heslo · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27833-7851 (mobile 27833-7993)
function OrganizerLoginPage() {
  const { from } = Route.useSearch()
  const { t } = useTranslation("auth")

  return (
    <>
      <Seo title={t("organizerLogin.title")} />
      <AuthLayout isCentered>
        <h1 className="text-center text-2xl font-bold">{t("organizerLogin.title")}</h1>
        <p className="text-center">{t("organizerLogin.description")}</p>
        <div className="mt-8">
          <SignInWithRedirect
            from={from}
            accountType="ORGANIZER"
            fallback={ROUTES.organizer.home}
          />
        </div>
        <div className="flex flex-col gap-4 border-t border-border pt-4">
          <Button
            asChild
            size="lg"
            variant="outline"
          >
            <Link to={ROUTES.organizer.register}>{t("organizerLogin.createAccount")}</Link>
          </Button>
          <Link
            to={ROUTES.participant.login}
            className="flex items-center justify-center gap-2 text-sm text-link underline"
          >
            {t("organizerLogin.participantLink")}{" "}
            <ArrowRight
              aria-hidden
              className="size-4"
            />
          </Link>
        </div>
      </AuthLayout>
    </>
  )
}
